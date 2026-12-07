import { execFileSync } from 'node:child_process';

const configured = process.env.GITHUB_BASE_SHA || '';
const base = /^[a-f0-9]{40}$/i.test(configured) && !/^0+$/.test(configured) ? configured : 'HEAD^';
const diff = execFileSync('git', ['diff', '--no-ext-diff', '--unified=0', base, 'HEAD'], {
  encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
});
const checks = [
  /-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16})\b/,
  /postgres(?:ql)?:\/\/[^\s:'"/]+:[^\s'"@$]+@/i,
  /^\+\s*(?:JWT_SECRET|SESSION_SECRET|DATABASE_PASSWORD)\s*=\s*['"]?[\w+/=-]{24,}/i,
];

let path;
let findings = 0;
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ b/')) path = line.slice(6);
  else if (line.startsWith('+') && !line.startsWith('+++') && checks.some(pattern => pattern.test(line))) {
    process.stderr.write(`Potential credential signature in ${path ?? 'changed file'}\n`);
    findings += 1;
  }
}
if (findings) process.exitCode = 1;
else process.stdout.write('Changed-line credential signature scan passed\n');
