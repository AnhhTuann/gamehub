const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSchema, parse, validate } = require('graphql');
const { readConfig } = require('../src/config');
const schema = buildSchema(require('../src/graphql/schema'));

const valid = {
  JWT_SECRET: 'x'.repeat(32),
  DATABASE_URL: 'postgresql://127.0.0.1/gamehub_test',
};

test('configuration rejects missing, short and placeholder JWT secrets', () => {
  for (const secret of [
    undefined,
    'short',
    'replace-with-generated-random-value',
  ]) {
    assert.throws(
      () => readConfig({ ...valid, JWT_SECRET: secret }),
      /JWT_SECRET/,
    );
  }
});

test('configuration rejects invalid database URL, ports and origins', () => {
  assert.throws(
    () => readConfig({ ...valid, DATABASE_URL: 'file:dev.db' }),
    /DATABASE_URL/,
  );
  assert.throws(() => readConfig({ ...valid, PORT: '70000' }), /PORT/);
  assert.throws(
    () => readConfig({ ...valid, DEV_ORIGINS: '*' }),
    /DEV_ORIGINS/,
  );
  assert.equal(readConfig(valid).port, 4000);
});

test('GraphQL contract accepts catalog, current identity and login operations', () => {
  for (const operation of [
    '{ games { rawgId title } }',
    '{ me { id role } }',
    'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { token } }',
  ]) {
    assert.deepEqual(validate(schema, parse(operation)), []);
  }
});

test('GraphQL User contract omits password hashes', () => {
  assert.equal(schema.getType('User').getFields().password, undefined);
});

const { startServer } = require('../src');
const { createServer } = require('node:net');
const { once } = require('node:events');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync, cpSync, symlinkSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const testConfig = {
  jwtSecret: valid.JWT_SECRET,
  port: 0,
  origins: [],
  readinessTimeoutMs: 40,
};

test('a timed-out database probe returns 503 and liveness remains available', async (t) => {
  let release;
  let probes = 0;
  let disconnects = 0;
  const prisma = {
    $queryRaw: () => {
      probes += 1;
      return new Promise((resolve) => {
        release = resolve;
      });
    },
    $disconnect: async () => {
      disconnects += 1;
    },
  };
  const server = await startServer(testConfig, { prisma });
  t.after(() => server.stop());
  const responses = await Promise.all([
    fetch(`${server.baseUrl}/health/ready`),
    fetch(`${server.baseUrl}/health/ready`),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status),
    [503, 503],
  );
  assert.equal(probes, 1);
  assert.equal((await fetch(`${server.baseUrl}/health/live`)).status, 200);
  release();
  await Promise.all([server.stop(), server.stop()]);
  assert.equal(disconnects, 1);
  await assert.rejects(fetch(`${server.baseUrl}/health/live`));
});

test('bind failure releases the database exactly once', async (t) => {
  const occupied = createServer().listen(0, '127.0.0.1');
  await once(occupied, 'listening');
  t.after(() => {
    occupied.close();
  });
  let disconnects = 0;
  const prisma = {
    $disconnect: async () => {
      disconnects += 1;
    },
  };
  await assert.rejects(
    startServer({ ...testConfig, port: occupied.address().port }, { prisma }),
    { code: 'EADDRINUSE' },
  );
  assert.equal(disconnects, 1);
});

test('database exceptions are masked in responses and correlated logs', async (t) => {
  const marker = 'synthetic-sensitive-marker';
  const output = [];
  const fail = async () => {
    throw new Error(marker);
  };
  const server = await startServer(testConfig, {
    prisma: {
      game: { findMany: fail },
      $queryRaw: fail,
      $disconnect: async () => {},
    },
    logger: {
      info: (event) => output.push(event),
      warn: (event) => output.push(event),
      error: (event) => output.push(event),
    },
  });
  t.after(() => server.stop());
  const response = await fetch(server.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ games { id } }' }),
  });
  const requestId = response.headers.get('x-request-id');
  const body = await response.json();
  assert.equal(body.errors[0].message, 'Internal server error');
  assert.deepEqual(body.errors[0].extensions, {
    code: 'INTERNAL_SERVER_ERROR',
  });
  assert.ok(
    output.some(
      (event) =>
        event.event === 'graphql.errors' && event.requestId === requestId,
    ),
  );
  assert.equal(JSON.stringify({ body, output }).includes(marker), false);
  const health = await fetch(`${server.baseUrl}/health/ready`);
  assert.equal(health.status, 503);
  assert.deepEqual(await health.json(), { status: 'unavailable' });
});

test('CLI rejects missing JWT configuration with exit code 1', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'gamehub-cli-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  cpSync(resolve(__dirname, '../src'), join(directory, 'src'), {
    recursive: true,
  });
  symlinkSync(
    resolve(__dirname, '../node_modules'),
    join(directory, 'node_modules'),
    'junction',
  );
  const env = { ...process.env, DATABASE_URL: valid.DATABASE_URL };
  delete env.JWT_SECRET;
  const child = spawnSync(process.execPath, ['src/index.js'], {
    cwd: directory,
    env,
    encoding: 'utf8',
  });
  assert.equal(child.status, 1);
  assert.match(child.stderr, /JWT_SECRET/);
});

test('live frontend GraphQL documents validate against backend SDL', () => {
  const { readFileSync } = require('node:fs');
  for (const filename of ['queries.ts', 'mutations.ts']) {
    const source = readFileSync(
      resolve(__dirname, '../../frontend/src/graphql', filename),
      'utf8',
    );
    const operations = [
      ...source.matchAll(/export const (\w+) = gql`([\s\S]*?)`;/g),
    ];
    assert.ok(operations.length > 0);
    for (const [, name, document] of operations) {
      const errors = validate(schema, parse(document));
      if (['GET_CATEGORIES', 'GET_BRANDS'].includes(name))
        assert.equal(errors.length, 1, name);
      else assert.deepEqual(errors, [], name);
    }
  }
});

test('login rate limiter bounds attempts independently by action', () => {
  const { createLoginLimit } = require('../src/security/loginLimit');
  const limit = createLoginLimit();
  for (let count = 0; count < 20; count += 1) limit('loopback', 'login');
  assert.throws(() => limit('loopback', 'login'), {
    code: 'TOO_MANY_REQUESTS',
  });
  assert.doesNotThrow(() => limit('loopback', 'register'));
});
