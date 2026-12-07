const { isAbsolute, resolve } = require('node:path');
require('dotenv').config({ path: resolve(__dirname, '../.env') });

class ConfigError extends Error {
  name = 'ConfigError';
}

function getJwtSecret(env = process.env) {
  const secret = env.JWT_SECRET;
  if (
    !secret ||
    secret.trim() !== secret ||
    secret.length < 32 ||
    /^change|^replace/i.test(secret)
  ) {
    throw new ConfigError(
      'JWT_SECRET must be a generated secret of at least 32 characters',
    );
  }
  return secret;
}

function readConfig(env = process.env) {
  const jwtSecret = getJwtSecret(env);
  const database = URL.parse(env.DATABASE_URL ?? '');
  if (
    !database?.hostname ||
    !['postgres:', 'postgresql:'].includes(database.protocol) ||
    database.pathname.length < 2
  ) {
    throw new ConfigError('DATABASE_URL must be a PostgreSQL connection URL');
  }
  const port = env.PORT === undefined ? 4000 : Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigError('PORT must be an integer from 1 to 65535');
  }
  if (
    env.NODE_ENV &&
    !['development', 'test', 'staging', 'production'].includes(env.NODE_ENV)
  )
    throw new ConfigError('Unsupported NODE_ENV');
  const production = ['production', 'staging'].includes(env.NODE_ENV);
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
      url.origin !== origin ||
      (production && url.protocol !== 'https:')
    ) {
      throw new ConfigError(
        'DEV_ORIGINS must contain comma-separated HTTP origins',
      );
    }
  }
  const heartbeatFile = env.GAMEHUB_HEARTBEAT_FILE;
  if (
    production &&
    (!origins.length || !heartbeatFile || !isAbsolute(heartbeatFile))
  )
    throw new ConfigError(
      'Staging and production require HTTPS origins and an absolute GAMEHUB_HEARTBEAT_FILE',
    );
  if (
    env.TRUST_LOOPBACK_PROXY != null &&
    !['0', '1'].includes(env.TRUST_LOOPBACK_PROXY)
  )
    throw new ConfigError('TRUST_LOOPBACK_PROXY must be 0 or 1');
  return {
    jwtSecret,
    port,
    origins,
    production,
    heartbeatFile,
    trustLoopbackProxy: env.TRUST_LOOPBACK_PROXY === '1',
  };
}

module.exports = { getJwtSecret, readConfig };
