const { createServer } = require('node:http');
const { PrismaClient } = require('@prisma/client');
const express = require('express');
const { readConfig, getJwtSecret } = require('./config');
const { createApp } = require('./app/createApp');

const logger = {
  info: (event) => console.info(JSON.stringify(event)),
  warn: (event) => console.warn(JSON.stringify(event)),
  error: (event) => console.error(JSON.stringify(event)),
};

async function startServer(config = readConfig(), dependencies = {}) {
  getJwtSecret({ JWT_SECRET: config.jwtSecret });
  const prisma = dependencies.prisma ?? new PrismaClient();
  const log = dependencies.logger ?? logger;
  const app = express();
  const httpServer = createServer(app);
  let apollo;
  let shutdown;

  function stop() {
    shutdown ??= (async () => {
      try {
        if (apollo) await apollo.stop();
      } finally {
        await prisma.$disconnect();
      }
      log.info({ event: 'server.stopped' });
    })();
    return shutdown;
  }

  try {
    apollo = await createApp({ app, httpServer, prisma, config, logger: log });
    await new Promise((resolve, reject) => {
      const onError = (error) => reject(error);
      httpServer.once('error', onError);
      httpServer.listen(config.port, '127.0.0.1', () => {
        httpServer.removeListener('error', onError);
        resolve();
      });
    });
  } catch (error) {
    await stop().catch(() => log.error({ event: 'server.cleanup_failed' }));
    throw error;
  }

  const baseUrl = `http://127.0.0.1:${httpServer.address().port}`;
  log.info({ event: 'server.listening', port: httpServer.address().port });
  return { baseUrl, url: `${baseUrl}/graphql`, stop };
}

if (require.main === module) {
  startServer()
    .then(({ stop }) => {
      const shutdown = () =>
        stop().catch(() => {
          logger.error({ event: 'server.shutdown_failed' });
          process.exitCode = 1;
        });
      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
    })
    .catch((error) => {
      // Config diagnostics are constant messages, and OS errors are reported by code alone.
      logger.error({
        event: 'server.startup_failed',
        code: error.code === 'EADDRINUSE' ? 'EADDRINUSE' : 'STARTUP_FAILED',
        ...(error.name === 'ConfigError' ? { message: error.message } : {}),
      });
      process.exitCode = 1;
    });
}

module.exports = { startServer };
