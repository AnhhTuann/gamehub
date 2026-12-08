const { createServer } = require('node:http');
const express = require('express');
const { readConfig, getJwtSecret } = require('./config');

const logger = {
  info: (event) => console.info(JSON.stringify(event)),
  warn: (event) => console.warn(JSON.stringify(event)),
  error: (event) => console.error(JSON.stringify(event)),
};

async function startServer(config = readConfig(), dependencies = {}) {
  getJwtSecret({ JWT_SECRET: config.jwtSecret });
  const { runtimePrisma } = require('./database/client');
  const { createApp } = require('./app/createApp');
  const prisma = dependencies.prisma ?? runtimePrisma();
  const log = dependencies.logger ?? logger;
  const app = express();
  const httpServer = createServer(
    {
      maxHeaderSize: 12 * 1024,
      headersTimeout: config.headersTimeoutMs ?? 5000,
      requestTimeout: config.requestTimeoutMs ?? 10000,
      keepAliveTimeout: 4000,
      connectionsCheckingInterval: 1000,
    },
    app,
  );
  httpServer.maxConnections = 256;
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
