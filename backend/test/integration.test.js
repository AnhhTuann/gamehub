const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { randomUUID } = require('node:crypto');
const { PrismaClient, Prisma } = require('@prisma/client');
const { startServer } = require('../src');
const { createCartService } = require('../src/services/cartService');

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
let ownerCookie;

before(async () => {
  server = await startServer({
    jwtSecret: process.env.JWT_SECRET,
    port: 0,
    origins: ['http://127.0.0.1:3001'],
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

async function request(query, variables, cookie, headers = {}) {
  const response = await fetch(server.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://127.0.0.1:3001',
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, 200);
  const setCookie = response.headers.get('set-cookie');
  return {
    body: await response.json(),
    setCookie,
    cookie: setCookie?.split(';')[0],
  };
}

async function graphql(query, variables, cookie) {
  return (await request(query, variables, cookie)).body;
}

const loginOperation =
  'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { token expiresAt user { id role } } }';
const registerOperation =
  'mutation($email: String!, $password: String!) { register(email: $email, password: $password, name: "Local test") { user { id role } } }';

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
  const registered = await request(registerOperation, variables);
  assert.equal(registered.body.errors, undefined);
  userId = registered.body.data.register.user.id;

  const loggedIn = await request(loginOperation, variables);
  assert.equal(loggedIn.body.errors, undefined);
  assert.equal(loggedIn.body.data.login.token, null);
  assert.match(loggedIn.setCookie, /HttpOnly.*SameSite=Strict/);
  ownerCookie = loggedIn.cookie;
  const body = await graphql('{ me { id role } }', undefined, ownerCookie);
  assert.deepEqual(body, { data: { me: { id: userId, role: 'CUSTOMER' } } });
});

test('DT-10 expected failure: non-unique Cart.userId is invalid for findUnique', async () => {
  await assert.rejects(
    createCartService(prisma).getOrCreateCart('local-contract-fixture'),
    (error) =>
      error instanceof Prisma.PrismaClientValidationError &&
      /CartWhereUniqueInput/.test(error.message) &&
      /at least one of.*id/.test(error.message),
  );
});

test('live and ready endpoints work with PostgreSQL and emit a request ID', async () => {
  for (const [path, status] of [
    ['live', 'ok'],
    ['ready', 'ready'],
  ]) {
    const response = await fetch(`${server.baseUrl}/health/${path}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('x-request-id'), /^[a-f0-9-]{36}$/);
    assert.deepEqual(await response.json(), { status });
  }
});

test('CORS accepts only the configured browser origin', async () => {
  for (const [origin, status] of [
    ['http://127.0.0.1:3001', 204],
    ['http://example.invalid', 403],
  ]) {
    const response = await fetch(server.url, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(response.status, status);
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      status === 204 ? origin : null,
    );
  }
});

test('invalid input, missing resolvers and validation failures return controlled codes', async () => {
  const invalid = await graphql('{ game(id: "bad") { id } }');
  assert.equal(invalid.errors[0].extensions.code, 'BAD_USER_INPUT');
  const missing = await graphql(
    '{ user(id: "not-used"){id} cart(id: "not-used"){id} order(id: "not-used"){id} }',
  );
  assert.deepEqual(
    missing.errors.map((error) => error.extensions.code),
    ['UNAUTHENTICATED', 'NOT_FOUND', 'UNAUTHENTICATED'],
  );
  const response = await fetch(server.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ absentField }' }),
  });
  assert.equal(response.status, 400);
  assert.equal(
    (await response.json()).errors[0].extensions.code,
    'GRAPHQL_VALIDATION_FAILED',
  );
});

test('restricted features fail closed before service or database writes', async () => {
  const token = ownerCookie;
  for (const [operation, credential] of [
    ['{ users { id } }', undefined],
    ['{ orders { id } }', token],
    [
      'mutation { updateOrderStatus(id: "not-used", status: "PENDING") { id } }',
      token,
    ],
    [
      'mutation { createOrder(customerName: "Local test", customerPhone: "fixture", items: []) { id } }',
      token,
    ],
    [
      'mutation { addGame(rawgId: 1, title: "Fixture", price: 1, stockQuantity: 1) { id } }',
      token,
    ],
    [
      'mutation { addToCart(rawgId: 1, title: "Fixture", price: 1, quantity: 1) { id } }',
      token,
    ],
    ['mutation { removeFromCart(cartItemId: "not-used") { id } }', token],
  ]) {
    const body = await graphql(operation, undefined, credential);
    assert.equal(body.errors[0].extensions.code, 'FORBIDDEN');
  }
});

test('owner order reads retain data while marking legacy SUCCESS as unverified', async () => {
  const order = await prisma.order.create({
    data: {
      userId,
      customerName: 'Local fixture',
      customerPhone: 'fixture',
      status: 'SUCCESS',
      totalAmount: 2,
    },
  });
  try {
    const token = ownerCookie;
    const body = await graphql(
      '{ myOrders { id status totalAmount } }',
      undefined,
      token,
    );
    assert.deepEqual(body, {
      data: {
        myOrders: [{ id: order.id, status: 'UNVERIFIED', totalAmount: 2 }],
      },
    });
    assert.equal(
      (await prisma.order.findUnique({ where: { id: order.id } })).status,
      'SUCCESS',
    );
  } finally {
    await prisma.order.delete({ where: { id: order.id } });
  }
});

test('public catalog never exposes the contributor identity', async () => {
  const fixture = await prisma.game.create({
    data: {
      rawgId: -1002,
      title: 'Private contributor fixture',
      addedById: userId,
    },
  });
  try {
    assert.deepEqual(
      await graphql(
        '{ gameByRawgId(rawgId: -1002) { title addedBy { email } } }',
      ),
      {
        data: { gameByRawgId: { title: fixture.title, addedBy: null } },
      },
    );
  } finally {
    await prisma.game.delete({ where: { id: fixture.id } });
  }
});

test('unreachable PostgreSQL yields JSON 503 while HTTP remains live', async () => {
  const disconnected = new PrismaClient({
    datasourceUrl: 'postgresql://localhost:1/gamehub_test?connect_timeout=1',
  });
  const process = await startServer(
    {
      jwtSecret: 'test-only-value-for-unavailable-postgres',
      port: 0,
      origins: [],
      readinessTimeoutMs: 250,
    },
    { prisma: disconnected },
  );
  try {
    const readiness = await fetch(`${process.baseUrl}/health/ready`);
    assert.equal(readiness.status, 503);
    assert.deepEqual(await readiness.json(), { status: 'unavailable' });
    assert.equal((await fetch(`${process.baseUrl}/health/live`)).status, 200);
  } finally {
    await process.stop();
  }
});

test('invalid GraphQL variables and JSON do not echo submitted values', async () => {
  const marker = 'fixture-only-secret-value';
  const invalidVariable = await fetch(server.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'query($rawgId: Int!) { gameByRawgId(rawgId: $rawgId) { id } }',
      variables: { rawgId: marker },
    }),
  });
  assert.equal(invalidVariable.status, 400);
  const variableError = await invalidVariable.json();
  assert.equal(variableError.errors[0].extensions.code, 'BAD_USER_INPUT');
  assert.equal(JSON.stringify(variableError).includes(marker), false);

  const malformed = await fetch(server.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"value":"' + marker,
  });
  assert.equal(malformed.status, 400);
  assert.deepEqual(await malformed.json(), {
    errors: [
      {
        message: 'Invalid request body',
        extensions: { code: 'BAD_USER_INPUT' },
      },
    ],
  });
});

test('existing bcrypt records still accept legacy passwords over 72 bytes', async () => {
  const bcrypt = require('bcrypt');
  const variables = {
    email: `legacy-${randomUUID()}@example.invalid`,
    password: 'a'.repeat(80),
  };
  const account = await prisma.user.create({
    data: {
      email: variables.email,
      password: await bcrypt.hash(variables.password, 10),
      name: 'Legacy fixture',
    },
  });
  try {
    const login = await graphql(
      'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { user { id } } }',
      variables,
    );
    assert.deepEqual(login, { data: { login: { user: { id: account.id } } } });
  } finally {
    await prisma.user.delete({ where: { id: account.id } });
  }
});

test('case-insensitive concurrent registration has one CUSTOMER winner', async () => {
  const email = `race-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  const attempts = await Promise.all([
    request(registerOperation, { email, password }),
    request(registerOperation, { email: email.toUpperCase(), password }),
  ]);
  try {
    const winner = attempts.find((item) => item.body.data?.register);
    const denied = attempts.find((item) => item.body.errors);
    assert.equal(winner.body.data.register.user.role, 'CUSTOMER');
    assert.equal(denied.body.errors[0].extensions.code, 'CONFLICT');
    assert.equal(await prisma.user.count({ where: { email } }), 1);
    const unsupported = await fetch(server.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://127.0.0.1:3001',
      },
      body: JSON.stringify({
        query:
          'mutation { register(email: "none@example.invalid", password: "valid-test-value", name: "Test", role: "ADMIN") { user { role } } }',
      }),
    });
    assert.equal(unsupported.status, 400);
    assert.equal(
      (await unsupported.json()).errors[0].extensions.code,
      'GRAPHQL_VALIDATION_FAILED',
    );
  } finally {
    await prisma.user.deleteMany({ where: { email } });
  }
});

test('owner-scoped aliases and nested order reads isolate two customers', async () => {
  const vars = {
    email: `other-${randomUUID()}@example.invalid`,
    password: randomUUID(),
  };
  const other = await request(registerOperation, vars);
  const otherId = other.body.data.register.user.id;
  const order = await prisma.order.create({
    data: {
      userId: otherId,
      customerName: 'Other fixture',
      customerPhone: 'fixture',
      totalAmount: 0,
    },
  });
  try {
    const query =
      'query($user: ID!, $order: ID!) { account: user(id: $user) { ...Private } purchase: order(id: $order) { id customerPhone items { game { addedBy { email } } } } } fragment Private on User { id email phone address }';
    assert.deepEqual(
      await graphql(query, { user: otherId, order: order.id }, ownerCookie),
      {
        data: { account: null, purchase: null },
      },
    );
    const staleTab = await request(
      '{ myOrders { id } }',
      undefined,
      other.cookie,
      {
        'X-GameHub-Account': userId,
      },
    );
    assert.equal(staleTab.body.errors[0].extensions.code, 'UNAUTHENTICATED');
    const staleLogout = await request(
      'mutation { logout }',
      undefined,
      other.cookie,
      { 'X-GameHub-Account': userId },
    );
    assert.equal(staleLogout.body.errors[0].extensions.code, 'UNAUTHENTICATED');
    assert.equal(staleLogout.setCookie, null);
    const wildcardLogin = await request(loginOperation, {
      email: vars.email.replace(/^other-/, '%'),
      password: vars.password,
    });
    assert.equal(wildcardLogin.body.errors[0].message, 'Invalid credentials');
    const owned = await graphql(
      query,
      { user: otherId, order: order.id },
      other.cookie,
    );
    assert.equal(owned.data.account.email, vars.email);
    assert.equal(owned.data.purchase.id, order.id);
    assert.equal(
      (await graphql('{ myCart { id } }', undefined, ownerCookie)).errors[0]
        .extensions.code,
      'FORBIDDEN',
    );
  } finally {
    await prisma.order.delete({ where: { id: order.id } });
    await prisma.user.delete({ where: { id: otherId } });
  }
});

test('logout, logout all and expiry invalidate server-side sessions', async () => {
  const vars = {
    email: `revoke-${randomUUID()}@example.invalid`,
    password: randomUUID(),
  };
  const first = await request(registerOperation, vars);
  const id = first.body.data.register.user.id;
  const second = await request(loginOperation, vars);
  try {
    assert.equal(
      (await graphql('mutation { logout }', undefined, first.cookie)).data
        .logout,
      true,
    );
    assert.equal(
      (await graphql('{ me { id } }', undefined, first.cookie)).errors[0]
        .extensions.code,
      'UNAUTHENTICATED',
    );
    const third = await request(loginOperation, vars);
    assert.equal(
      (await graphql('mutation { logoutAll }', undefined, second.cookie)).data
        .logoutAll,
      true,
    );
    assert.equal(
      (await graphql('{ me { id } }', undefined, third.cookie)).errors[0]
        .extensions.code,
      'UNAUTHENTICATED',
    );

    const latest = await request(loginOperation, vars);
    await prisma.authSession.updateMany({
      where: { userId: id },
      data: { expiresAt: new Date(0) },
    });
    assert.equal(
      (await graphql('{ me { id } }', undefined, latest.cookie)).errors[0]
        .extensions.code,
      'UNAUTHENTICATED',
    );
  } finally {
    await prisma.user.delete({ where: { id } });
  }
});

test('current role controls admin access and account changes permanently revoke old cookies', async () => {
  const vars = {
    email: `roles-${randomUUID()}@example.invalid`,
    password: randomUUID(),
  };
  const first = await request(registerOperation, vars);
  const id = first.body.data.register.user.id;
  try {
    assert.equal(
      (await graphql('{ canViewAdmin }', undefined, first.cookie)).data
        .canViewAdmin,
      false,
    );
    for (const role of ['STAFF', 'WAREHOUSE', 'ADMIN', 'UNKNOWN']) {
      await prisma.user.update({ where: { id }, data: { role } });
      const result = await request(loginOperation, vars);
      if (role === 'UNKNOWN') {
        assert.equal(result.body.errors[0].message, 'Invalid credentials');
        continue;
      }
      assert.equal(
        (await graphql('{ canViewAdmin }', undefined, result.cookie)).data
          .canViewAdmin,
        role === 'ADMIN',
      );
      assert.equal(
        (await graphql('{ users { id } }', undefined, result.cookie)).errors[0]
          .extensions.code,
        'FORBIDDEN',
      );
    }
    await prisma.user.update({ where: { id }, data: { role: 'CUSTOMER' } });
    const active = await request(loginOperation, vars);
    await prisma.user.update({ where: { id }, data: { isActive: false } });
    assert.equal(
      (await request(loginOperation, vars)).body.errors[0].message,
      'Invalid credentials',
    );
    assert.equal(
      (await graphql('{ me { id } }', undefined, active.cookie)).errors[0]
        .extensions.code,
      'UNAUTHENTICATED',
    );
    await prisma.user.update({ where: { id }, data: { isActive: true } });
    for (const cookie of [first.cookie, active.cookie]) {
      assert.equal(
        (await graphql('{ me { id } }', undefined, cookie)).errors[0].extensions
          .code,
        'UNAUTHENTICATED',
      );
    }
  } finally {
    await prisma.user.delete({ where: { id } });
  }
});

test('legacy bearer tokens, invalid cookies and originless logout have no authority', async () => {
  const { sign } = require('jsonwebtoken');
  const legacy = sign({ userId, role: 'ADMIN' }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
  const invalid = await request('{ me { id } }', undefined, undefined, {
    Authorization: `Bearer ${legacy}`,
  });
  assert.equal(invalid.body.errors[0].extensions.code, 'UNAUTHENTICATED');
  assert.equal(
    (
      await graphql(
        '{ me { id } }',
        undefined,
        'gamehub_session=' + 'f'.repeat(64),
      )
    ).errors[0].extensions.code,
    'UNAUTHENTICATED',
  );
  const response = await fetch(server.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ownerCookie },
    body: JSON.stringify({ query: 'mutation { logout }' }),
  });
  assert.equal((await response.json()).errors[0].extensions.code, 'FORBIDDEN');
  assert.equal(
    (await graphql('{ me { id } }', undefined, ownerCookie)).data.me.id,
    userId,
  );
});
