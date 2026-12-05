const { randomUUID } = require('node:crypto');
const { ApolloServer } = require('@apollo/server');
const {
  ApolloServerPluginDrainHttpServer,
} = require('@apollo/server/plugin/drainHttpServer');
const { expressMiddleware } = require('@as-integrations/express5');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const typeDefs = require('../graphql/schema');
const { createResolvers } = require('../graphql/resolvers');
const { createReadiness } = require('../database/readiness');
const { formatGraphqlError } = require('../shared/errors');
const { uuid } = require('../shared/validation');

function getUser(authorization, secret) {
  if (!authorization?.startsWith('Bearer ')) return null;
  try {
    const claims = jwt.verify(authorization.slice(7), secret, {
      algorithms: ['HS256'],
    });
    if (typeof claims?.userId !== 'string') return null;
    return { userId: uuid(claims.userId) };
  } catch {
    return null;
  }
}

async function createApp({ app, httpServer, prisma, config, logger }) {
  const ready = createReadiness(prisma, config.readinessTimeoutMs ?? 1000);
  const server = new ApolloServer({
    typeDefs,
    resolvers: createResolvers(prisma, config.jwtSecret),
    includeStacktraceInErrorResponses: false,
    stopOnTerminationSignals: false,
    formatError: formatGraphqlError,
    logger: {
      debug() {},
      info() {},
      warn() {
        logger.warn({ event: 'apollo.warning' });
      },
      error() {
        logger.error({ event: 'apollo.error' });
      },
    },
    plugins: [
      ApolloServerPluginDrainHttpServer({
        httpServer,
        stopGracePeriodMillis: 3000,
      }),
      {
        async requestDidStart() {
          return {
            async didEncounterErrors({ errors, contextValue }) {
              logger.warn({
                event: 'graphql.errors',
                requestId: contextValue?.requestId,
                codes: errors.map(
                  (error) => formatGraphqlError(error, error).extensions.code,
                ),
              });
            },
          };
        },
      },
    ],
  });

  app.disable('x-powered-by');
  app.use((req, res, next) => {
    req.requestId = randomUUID();
    res.set('X-Request-Id', req.requestId);
    next();
  });
  app.get('/health/live', (_, res) => res.json({ status: 'ok' }));
  app.get('/health/ready', async (req, res) => {
    const available = await ready();
    if (!available)
      logger.warn({ event: 'database.unavailable', requestId: req.requestId });
    res
      .status(available ? 200 : 503)
      .json({ status: available ? 'ready' : 'unavailable' });
  });

  await server.start();
  app.use(
    '/graphql',
    (req, res, next) => {
      if (
        req.headers.origin !== undefined &&
        !config.origins.includes(req.headers.origin)
      ) {
        logger.warn({ event: 'http.origin_denied', requestId: req.requestId });
        return res.status(403).json({
          errors: [
            {
              message: 'Origin is not allowed',
              extensions: { code: 'FORBIDDEN' },
            },
          ],
        });
      }
      next();
    },
    cors({ origin: config.origins, exposedHeaders: ['X-Request-Id'] }),
    express.json(),
    expressMiddleware(server, {
      context: async ({ req }) => ({
        user: getUser(req.headers.authorization, config.jwtSecret),
        requestId: req.requestId,
      }),
    }),
  );

  app.use((error, req, res, next) => {
    if (res.headersSent) {
      logger.warn({
        event: 'http.response_interrupted',
        requestId: req.requestId,
      });
      return next(new Error('Response interrupted'));
    }
    const badInput =
      error.type === 'entity.parse.failed' || error.type === 'entity.too.large';
    const status =
      error.type === 'entity.too.large' ? 413 : badInput ? 400 : 500;
    logger.warn({ event: 'http.error', requestId: req.requestId, status });
    res.status(status).json({
      errors: [
        {
          message: badInput ? 'Invalid request body' : 'Internal server error',
          extensions: {
            code: badInput ? 'BAD_USER_INPUT' : 'INTERNAL_SERVER_ERROR',
          },
        },
      ],
    });
  });
  return server;
}

module.exports = { createApp };
