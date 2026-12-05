const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { randomUUID } = require('node:crypto');
const { PrismaClient, Prisma } = require('@prisma/client');
const { startServer } = require('../src');
const cart = require('../src/services/cartService');

const target = URL.parse(process.env.DATABASE_URL || '');
if (
  !target ||
  !['127.0.0.1', 'localhost'].includes(target.hostname) ||
  target.pathname !== '/gamehub_test'
) {
  throw new Error(
    'Integration suite requires a dedicated loopback gamehub_test database',
  );
}
const prisma = new PrismaClient();
let server;
let userId;

before(async () => {
  server = await startServer({
    jwtSecret: process.env.JWT_SECRET,
    port: 0,
    origins: [],
  });
});

after(async () => {
  try {
    if (server) await server.stop();
    if (userId) await prisma.user.delete({ where: { id: userId } });
  } finally {
    await prisma.$disconnect();
  }
});

async function graphql(query, variables, token) {
  const response = await fetch(server.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 200);
  return response.json();
}

test('PostgreSQL is reachable and the real catalog includes the seeded row', async () => {
  await prisma.$queryRaw`SELECT 1`;
  const body = await graphql('{ games { rawgId title } }');
  assert.equal(body.errors, undefined);
  assert.ok(
    body.data.games.some(
      (game) =>
        game.rawgId === -1001 && game.title === 'GameHub development fixture',
    ),
  );
});

test('guest me query requires authentication', async () => {
  const body = await graphql('{ me { id } }');
  assert.match(body.errors[0].message, /Not authenticated/);
});

test('register and login establish a session readable through me', async () => {
  const variables = {
    email: `dev-test-${randomUUID()}@example.invalid`,
    password: randomUUID(),
  };
  const registered = await graphql(
    'mutation($email: String!, $password: String!) { register(email: $email, password: $password, name: "Local test") { user { id } } }',
    variables,
  );
  assert.equal(registered.errors, undefined);
  userId = registered.data.register.user.id;

  const loggedIn = await graphql(
    'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { token } }',
    variables,
  );
  assert.equal(loggedIn.errors, undefined);
  const body = await graphql(
    '{ me { id role } }',
    undefined,
    loggedIn.data.login.token,
  );
  assert.deepEqual(body, { data: { me: { id: userId, role: 'CUSTOMER' } } });
});

test('DT-10 expected failure: non-unique Cart.userId is invalid for findUnique', async () => {
  await assert.rejects(
    cart.getOrCreateCart('local-contract-fixture'),
    (error) =>
      error instanceof Prisma.PrismaClientValidationError &&
      /CartWhereUniqueInput/.test(error.message) &&
      /at least one of.*id/.test(error.message),
  );
});
