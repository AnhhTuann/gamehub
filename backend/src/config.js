const { resolve } = require('node:path');
require('dotenv').config({ path: resolve(__dirname, '../.env') });

function getJwtSecret(env = process.env) {
  const secret = env.JWT_SECRET;
  if (
    !secret ||
    secret.trim() !== secret ||
    secret.length < 32 ||
    /^change|^replace/i.test(secret)
  ) {
    throw new Error(
      'JWT_SECRET must be a generated secret of at least 32 characters',
    );
  }
  return secret;
}

function readConfig(env = process.env) {
  const jwtSecret = getJwtSecret(env);
  if (!/^postgres(?:ql)?:\/\/[^\s]+$/.test(env.DATABASE_URL || '')) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL');
  }
  const port = env.PORT === undefined ? 4000 : Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535');
  }
  const origins = (
    env.DEV_ORIGINS ?? 'http://127.0.0.1:3001,http://localhost:3001'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const origin of origins) {
    const url = URL.parse(origin);
    if (
      !url ||
      !['http:', 'https:'].includes(url.protocol) ||
      url.origin !== origin
    ) {
      throw new Error('DEV_ORIGINS must contain comma-separated HTTP origins');
    }
  }
  return { jwtSecret, port, origins };
}

module.exports = { getJwtSecret, readConfig };
