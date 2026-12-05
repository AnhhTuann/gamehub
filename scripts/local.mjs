import { spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { parseEnv } from 'node:util';
import { readCatalog } from './smoke.mjs';

const command = process.argv[2];
const npm = process.execPath;
const npmCli = process.env.npm_execpath;
const children = new Set();
const fileEnv = path => existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
const writeNew = (path, contents) => {
  if (!existsSync(path)) writeFileSync(path, contents, { flag: 'wx', mode: 0o600 });
};
const random = () => randomBytes(32).toString('hex');

function run(program, args, options = {}) {
  const result = spawnSync(program, args, { stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${program} command failed (exit ${result.status})`);
}

function compose(...args) {
  run('docker', ['compose', ...args]);
}

function portNumber(value) {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid local port');
  return port;
}

function checkPort(port) {
  return new Promise((resolve, reject) => {
    const socket = createServer();
    socket.once('error', () => reject(new Error(`Port ${port} is unavailable`)));
    socket.listen(port, '127.0.0.1', () => socket.close(resolve));
  });
}

function doctor() {
  const nodeVersion = readFileSync('.nvmrc', 'utf8').trim();
  if (process.versions.node !== nodeVersion) throw new Error(`Use Node ${nodeVersion} (.nvmrc)`);
  const npmVersion = spawnSync(npm, [npmCli, '--version'], { encoding: 'utf8' });
  if (npmVersion.stdout?.trim() !== '10.9.11') throw new Error('Use npm 10.9.11');
  run('docker', ['compose', 'version']);
  run('docker', ['info', '--format', 'Docker engine {{.ServerVersion}}']);
}

function settings() {
  const root = { ...fileEnv('.env'), ...process.env };
  const db = root.GAMEHUB_DB_NAME || 'gamehub_dev';
  const dbPort = portNumber(root.GAMEHUB_DB_PORT || 55432);
  const password = root.GAMEHUB_DB_PASSWORD;
  if (!['gamehub_dev', 'gamehub_test'].includes(db) || !/^[a-f0-9]{64}$/.test(password || '')) {
    throw new Error('Run setup to generate .env and use a dedicated gamehub_dev or gamehub_test database');
  }
  const webPort = portNumber(root.GAMEHUB_WEB_PORT || 3001);
  const apiPort = portNumber(root.GAMEHUB_API_PORT || 4000);
  return {
    db, dbPort, webPort, apiPort,
    url: `postgresql://gamehub:${password}@127.0.0.1:${dbPort}/${db}?schema=public`,
  };
}

function install(app) {
  const fingerprint = createHash('sha256')
    .update(process.versions.node)
    .update(readFileSync(`${app}/package-lock.json`))
    .update(readFileSync(`${app}/package.json`)).digest('hex');
  const stamp = `${app}/node_modules/.gamehub-lock`;
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === fingerprint) return;
  run(npm, [npmCli, 'ci'], { cwd: app });
  writeFileSync(stamp, fingerprint);
}

function launch(app, entry, args = [], env = {}) {
  const child = spawn(process.execPath, [entry, ...args], {
    cwd: app, stdio: 'inherit', env: { ...process.env, ...env },
  });
  children.add(child);
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      children.delete(child);
      resolve({ code, signal });
    });
  });
}

let stopping = false;
function stop() {
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  if (children.size) {
    setTimeout(() => {
      for (const child of children) child.kill('SIGKILL');
    }, 5000).unref();
  }
}

async function main() {
  if (command === 'doctor') return doctor();
  if (command === 'setup') {
    doctor();
    writeNew('.env', `GAMEHUB_DB_PASSWORD=${random()}\n`);
    const config = settings();
    writeNew('backend/.env', [
      `DATABASE_URL=${config.url}`,
      `JWT_SECRET=${random()}`,
      `PORT=${config.apiPort}`,
      `DEV_ORIGINS=http://127.0.0.1:${config.webPort},http://localhost:${config.webPort}`,
      '',
    ].join('\n'));
    writeNew('frontend/.env', `VITE_GRAPHQL_URL=http://127.0.0.1:${config.apiPort}/graphql\nVITE_RAWG_API_KEY=\n`);
    install('backend');
    install('frontend');
    return run(npm, [npmCli, 'run', 'db:generate'], { cwd: 'backend' });
  }
  if (command === 'db:down') return compose('down');
  const config = settings();
  if (command === 'db:up') return compose('up', '-d', '--wait', '--wait-timeout', '90');
  if (command === 'db:init') {
    const backend = fileEnv('backend/.env');
    const url = process.env.DATABASE_URL ?? backend.DATABASE_URL;
    if (url !== config.url) throw new Error('DATABASE_URL must match the dedicated Compose database');
    compose('exec', '-T', 'postgres', 'pg_isready', '-U', 'gamehub', '-d', config.db);
    return run(npm, [npmCli, 'exec', '--no', '--', 'prisma', 'db', 'push', '--skip-generate'], { cwd: 'backend' });
  }
  if (command !== 'dev') throw new Error('Unknown local workflow command');

  const backend = { ...fileEnv('backend/.env'), ...process.env };
  const apiPort = portNumber(backend.PORT || config.apiPort);
  await checkPort(apiPort);
  await checkPort(config.webPort);
  compose('exec', '-T', 'postgres', 'pg_isready', '-U', 'gamehub', '-d', config.db);

  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  const api = launch('backend', 'src/index.js');
  const deadline = Date.now() + 30_000;
  let ready = false;
  while (!ready && !stopping && children.size) {
    try {
      await readCatalog(`http://127.0.0.1:${apiPort}/graphql`);
      ready = true;
    } catch {
      if (Date.now() >= deadline) throw new Error('Catalog unavailable after 30 seconds. Check db:init and backend configuration.');
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  if (!ready) {
    if (stopping) return;
    throw new Error('Backend exited before readiness');
  }

  const web = launch('frontend', 'node_modules/vite/bin/vite.js', [
    '--host', '127.0.0.1', '--port', String(config.webPort), '--strictPort',
  ]);
  const exit = await Promise.race([api, web]);
  if (!stopping) throw new Error(`Development process exited (${exit.code ?? exit.signal})`);
  await Promise.all([api, web]);
}

main().catch(error => {
  console.error(error.message);
  stop();
  process.exitCode = 1;
});
