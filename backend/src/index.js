const express = require('express');
const { ApolloServer } = require('@apollo/server');
const {
  ApolloServerPluginDrainHttpServer,
} = require('@apollo/server/plugin/drainHttpServer');
const { expressMiddleware } = require('@apollo/server/express4');
const { createServer } = require('node:http');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { readConfig } = require('./config');
const typeDefs = require('./graphql/schema');
const resolvers = require('./graphql/resolvers');

async function startServer({ jwtSecret, port, origins } = readConfig()) {
  const app = express();
  const httpServer = createServer(app);
  const server = new ApolloServer({
    typeDefs,
    resolvers,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
    stopOnTerminationSignals: false,
  });
  await server.start();

  app.use(
    '/graphql',
    cors({ origin: origins }),
    express.json(),
    expressMiddleware(server, {
      context: async ({ req }) => {
        const authorization = req.headers.authorization;
        if (!authorization?.startsWith('Bearer ')) return { user: null };
        try {
          return { user: jwt.verify(authorization.slice(7), jwtSecret) };
        } catch {
          return { user: null };
        }
      },
    }),
  );

  try {
    await new Promise((resolve, reject) => {
      httpServer.once('error', reject);
      httpServer.listen(port, '127.0.0.1', resolve);
    });
  } catch (error) {
    await server.stop();
    throw error;
  }
  return {
    url: `http://127.0.0.1:${httpServer.address().port}/graphql`,
    stop: () => server.stop(),
  };
}

if (require.main === module) {
  startServer()
    .then(({ url, stop }) => {
      console.log(`GraphQL ready at ${url}`);
      const shutdown = () =>
        stop().catch(() => {
          process.exitCode = 1;
        });
      process.once('SIGINT', shutdown);
      process.once('SIGTERM', shutdown);
    })
    .catch((error) => {
      console.error(`GraphQL startup failed: ${error.message}`);
      process.exitCode = 1;
    });
}

module.exports = { startServer };
