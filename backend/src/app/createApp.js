const { performance } = require('node:perf_hooks');
const { randomUUID } = require('node:crypto');
const { unwrapResolverError } = require('@apollo/server/errors');
const { ApolloServer } = require('@apollo/server');
const {
  ApolloServerPluginDrainHttpServer,
} = require('@apollo/server/plugin/drainHttpServer');
const {
  ApolloServerPluginLandingPageDisabled,
} = require('@apollo/server/plugin/disabled');
const { expressMiddleware } = require('@as-integrations/express5');
const express = require('express');
const cors = require('cors');
const typeDefs = require('../graphql/schema');
const { createResolvers } = require('../graphql/resolvers');
const { createReadiness } = require('../database/readiness');
const { AppError, formatGraphqlError } = require('../shared/errors');
const { createSessions } = require('../security/session');
const { createLoginLimit } = require('../security/loginLimit');
const { inspectOperation, limits } = require('../security/graphqlLimits');
const { accountLimits, createRateLimit } = require('../security/rateLimit');
const { workerHealthy } = require('../services/maintenance');

const HTTP_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-site',
};

function reject(res, status, code, message) {
  return res
    .status(status)
    .json({ errors: [{ message, extensions: { code } }] });
}

async function createApp({ app, httpServer, prisma, config, logger }) {
  const ready = createReadiness(prisma, config.readinessTimeoutMs ?? 1000);
  const commerceReady = () => workerHealthy(config.heartbeatFile);
  const sessions = createSessions(prisma, config.jwtSecret, config.production);
  const ipLimit = createRateLimit();
  const accountLimit = createRateLimit();
  const readJson = express.json({
    limit: limits.body,
    inflate: false,
    strict: true,
  });
  let active = 0;
  const server = new ApolloServer({
    typeDefs,
    resolvers: createResolvers(
      prisma,
      sessions,
      createLoginLimit(),
      config.production ? commerceReady : undefined,
    ),
    includeStacktraceInErrorResponses: false,
    stopOnTerminationSignals: false,
    allowBatchedHttpRequests: false,
    persistedQueries: false,
    introspection: !config.production,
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
      ApolloServerPluginLandingPageDisabled(),
      {
        async requestDidStart() {
          return {
            async didResolveOperation({ contextValue, operation, schema }) {
              const type =
                operation.operation === 'mutation'
                  ? schema.getMutationType()
                  : schema.getQueryType();
              const [field] = contextValue.roots;
              if (
                contextValue.roots.length === 1 &&
                Object.hasOwn(type.getFields(), field)
              )
                contextValue.setOperation(field);
              if (contextValue.disconnected())
                throw new AppError(
                  'REQUEST_ABORTED',
                  'Request was interrupted',
                );
            },
            async didEncounterErrors({ errors, contextValue }) {
              const retryAfter = errors
                .map(unwrapResolverError)
                .find((error) => error.retryAfter)?.retryAfter;
              if (retryAfter)
                contextValue?.res.set('Retry-After', String(retryAfter));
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
  app.set(
    'trust proxy',
    config.trustLoopbackProxy
      ? (address, hop) =>
          hop === 0 &&
          ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)
      : false,
  );
  app.use((req, res, next) => {
    const started = performance.now();
    req.requestId = randomUUID();
    res.set({ ...HTTP_HEADERS, 'X-Request-Id': req.requestId });
    if (config.production)
      res.set('Strict-Transport-Security', 'max-age=31536000');
    res.once('finish', () =>
      logger.info({
        event: 'http.request',
        requestId: req.requestId,
        operation: req.operation,
        status: res.statusCode,
        durationMs: Math.round(performance.now() - started),
      }),
    );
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
  app.get('/health/commerce', async (_, res) => {
    const available = (await ready()) && (await commerceReady());
    res
      .status(available ? 200 : 503)
      .json({ status: available ? 'ready' : 'unavailable' });
  });

  await server.start();
  const execute = expressMiddleware(server, {
    context: async ({ req }) => req.graphqlContext,
  });
  app.all(
    '/graphql',
    (req, res, next) => {
      if (
        req.headers.origin !== undefined &&
        !config.origins.includes(req.headers.origin)
      ) {
        logger.warn({ event: 'http.origin_denied', requestId: req.requestId });
        return reject(res, 403, 'FORBIDDEN', 'Origin is not allowed');
      }
      next();
    },
    cors({
      origin: config.origins,
      credentials: true,
      methods: ['POST', 'OPTIONS'],
      exposedHeaders: ['X-Request-Id', 'Retry-After'],
    }),
    async (req, res) => {
      if (req.method !== 'POST') {
        res.set('Allow', 'POST, OPTIONS');
        return reject(res, 405, 'METHOD_NOT_ALLOWED', 'GraphQL requires POST');
      }
      if (!req.is('application/json'))
        return reject(
          res,
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Expected application/json',
        );
      if (active >= (config.maxActiveRequests ?? 40)) {
        res.set('Retry-After', '1');
        return reject(res, 503, 'API_BUSY', 'API is busy');
      }
      const ip = req.ip.replace(/^::ffff:/, '');
      active += 1;
      try {
        ipLimit(`http:${ip}`, config.requestsPerMinute ?? 360);
        await new Promise((resolve, reject) =>
          readJson(req, res, (error) => (error ? reject(error) : resolve())),
        );
        const { cost, roots, mutation } = inspectOperation(
          req.body,
          config.production,
        );
        ipLimit(`work:${ip}`, 3600, Math.ceil(cost / 500));
        if (
          roots.some((root) =>
            [
              'games',
              'game',
              'gameByRawgId',
              'catalogPage',
              'catalogFacets',
              'catalogSuggestions',
            ].includes(root),
          )
        )
          ipLimit(`catalog:${ip}`, 180);
        const browserOrigin = config.origins.includes(req.headers.origin);
        if (mutation && !browserOrigin)
          throw new AppError('FORBIDDEN', 'Browser origin required');
        if (res.destroyed) return;
        const current = browserOrigin ? await sessions.read(req) : null;
        if (res.destroyed) return;
        const expectedAccount = req.get('X-GameHub-Account');
        const accountMismatch = Boolean(
          current && expectedAccount && expectedAccount !== current.userId,
        );
        const session = accountMismatch ? null : current;
        if (session) {
          accountLimit(`work:${session.userId}`, 900, Math.ceil(cost / 500));
          if (mutation)
            accountLimit(
              `${roots[0]}:${session.userId}`,
              Object.hasOwn(accountLimits, roots[0])
                ? accountLimits[roots[0]]
                : 90,
            );
        }
        req.graphqlContext = {
          session,
          user: session?.user,
          browserOrigin,
          accountMismatch,
          accountBound: Boolean(expectedAccount && session),
          res,
          ip,
          requestId: req.requestId,
          roots,
          setOperation: (operation) => {
            req.operation = operation;
          },
          disconnected: () => res.destroyed,
          audit: (event) => logger.info({ event, requestId: req.requestId }),
        };
        await execute(req, res);
      } catch (error) {
        if (!(error instanceof AppError)) throw error;
        logger.warn({
          event: 'graphql.rejected',
          code: error.code,
          requestId: req.requestId,
        });
        if (error.retryAfter) res.set('Retry-After', String(error.retryAfter));
        return reject(
          res,
          error.code === 'FORBIDDEN' ? 403 : error.retryAfter ? 429 : 400,
          error.code,
          error.message,
        );
      } finally {
        active -= 1;
      }
    },
  );

  app.use((error, req, res, next) => {
    if (res.headersSent || res.destroyed) {
      logger.warn({
        event: 'http.response_interrupted',
        requestId: req.requestId,
      });
      if (res.headersSent && !res.destroyed) res.destroy();
      return;
    }
    const responses = {
      'entity.parse.failed': [400, 'BAD_USER_INPUT', 'Invalid request body'],
      'request.aborted': [400, 'BAD_USER_INPUT', 'Invalid request body'],
      'request.size.invalid': [400, 'BAD_USER_INPUT', 'Invalid request body'],
      'entity.too.large': [413, 'BAD_USER_INPUT', 'Invalid request body'],
      'encoding.unsupported': [
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Unsupported request encoding',
      ],
      'charset.unsupported': [
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Unsupported request encoding',
      ],
    };
    const [status, code, message] = responses[error.type] ?? [
      500,
      'INTERNAL_SERVER_ERROR',
      'Internal server error',
    ];
    logger.warn({ event: 'http.error', requestId: req.requestId, status });
    return reject(res, status, code, message);
  });
  return server;
}

module.exports = { createApp };
