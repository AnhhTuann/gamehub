const { randomUUID } = require('node:crypto');
const { ApolloServer } = require('@apollo/server');
const {
  ApolloServerPluginDrainHttpServer,
} = require('@apollo/server/plugin/drainHttpServer');
const { expressMiddleware } = require('@as-integrations/express5');
const express = require('express');
const cors = require('cors');
const typeDefs = require('../graphql/schema');
const { createResolvers } = require('../graphql/resolvers');
const { createReadiness } = require('../database/readiness');
const { formatGraphqlError } = require('../shared/errors');
const { createSessions } = require('../security/session');
const { createLoginLimit } = require('../security/loginLimit');

async function createApp({ app, httpServer, prisma, config, logger }) {
  const ready = createReadiness(prisma, config.readinessTimeoutMs ?? 1000);
  const sessions = createSessions(
    prisma,
    config.jwtSecret,
    process.env.NODE_ENV === 'production',
  );
  const server = new ApolloServer({
    typeDefs,
    resolvers: createResolvers(prisma, sessions, createLoginLimit()),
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
    cors({
      origin: config.origins,
      credentials: true,
      exposedHeaders: ['X-Request-Id'],
    }),
    express.json(),
    expressMiddleware(server, {
      context: async ({ req, res }) => {
        const browserOrigin = config.origins.includes(req.headers.origin);
        const current = browserOrigin ? await sessions.read(req) : null;
        const expectedAccount = req.get('X-GameHub-Account');
        const accountMismatch = Boolean(
          current && expectedAccount && expectedAccount !== current.userId,
        );
        const session = accountMismatch ? null : current;
        res.set('Cache-Control', 'no-store');
        return {
          session,
          user: session?.user,
          browserOrigin,
          accountMismatch,
          accountBound: Boolean(expectedAccount && session),
          res,
          ip: req.ip,
          requestId: req.requestId,
          audit: (event) => logger.info({ event, requestId: req.requestId }),
        };
      },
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
