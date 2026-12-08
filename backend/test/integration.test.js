const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { randomInt, randomUUID } = require('node:crypto');
const { PrismaClient } = require('@prisma/client');
const { startServer } = require('../src');
const { syntheticSku } = require('../src/services/seed');
const { createOrderService } = require('../src/services/orderService');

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
let commerceApi;
let hardeningApi;
let userId;
let ownerCookie;

before(async () => {
  const config = {
    jwtSecret: process.env.JWT_SECRET,
    port: 0,
    origins: ['http://127.0.0.1:3001'],
  };
  server = await startServer(config);
  commerceApi = await startServer(config);
  hardeningApi = await startServer(config);
});

after(async () => {
  try {
    if (server) await server.stop();
    if (commerceApi) await commerceApi.stop();
    if (hardeningApi) await hardeningApi.stop();
    if (userId) {
      await prisma.cart.deleteMany({ where: { userId } });
      await prisma.user.delete({ where: { id: userId } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

async function request(
  query,
  variables,
  cookie,
  headers = {},
  url = server.url,
) {
  const response = await fetch(url, {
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

test('DT-10: concurrent cart creation returns the same owner cart', async () => {
  const owner = { id: userId, cookie: ownerCookie };
  const outcomes = await Promise.all(
    Array.from({ length: 6 }, () =>
      commerce(owner, '{ myCart { id items { id } } }'),
    ),
  );
  const cart = outcomes[0].data.myCart;
  assert.deepEqual(cart.items, []);
  assert.ok(outcomes.every((result) => result.data.myCart.id === cart.id));
  assert.equal(await prisma.cart.count({ where: { userId } }), 1);
  assert.equal(
    (await prisma.cart.findUnique({ where: { userId } })).id,
    cart.id,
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

test('invalid input, guest private calls and validation failures return controlled codes', async () => {
  const invalid = await graphql('{ game(id: "bad") { id } }');
  assert.equal(invalid.errors[0].extensions.code, 'BAD_USER_INPUT');
  const missing = await graphql(
    '{ user(id: "not-used"){id} cart(id: "not-used"){id} order(id: "not-used"){id} }',
  );
  assert.deepEqual(
    missing.errors.map((error) => error.extensions.code),
    ['UNAUTHENTICATED', 'UNAUTHENTICATED', 'UNAUTHENTICATED'],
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
      'mutation { addGame(rawgId: 1, title: "Fixture", price: 1, stockQuantity: 1) { id } }',
      token,
    ],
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
      rawgId: -9982,
      title: 'Private contributor fixture',
      addedById: userId,
    },
  });
  try {
    assert.deepEqual(
      await graphql(
        '{ gameByRawgId(rawgId: -9982) { title addedBy { email } } }',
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
      'UNAUTHENTICATED',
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

const quoteOperation =
  '{ myCart { id quote totalAmount items { id quantity unitPrice lineTotal game { id } } } }';
const addOperation =
  'mutation($id: ID!, $qty: Int!) { addToCart(gameId: $id, quantity: $qty) { id items { id quantity } } }';
const checkoutOperation =
  'mutation($key: ID!, $quote: String!, $phone: String!) { createOrder(idempotencyKey: $key, quote: $quote, customerName: "Fixture buyer", customerPhone: $phone) { id status totalAmount reservationExpiresAt items { quantity price } } }';
const cancelOperation =
  'mutation($id: ID!) { cancelOrder(id: $id) { id status } }';

async function commerce(owner, query, variables, boundId = owner.id) {
  return (
    await request(
      query,
      variables,
      owner.cookie,
      { 'X-GameHub-Account': boundId },
      owner.url,
    )
  ).body;
}

function errorCode(body) {
  return body.errors?.[0]?.extensions.code;
}

async function product(t, stockQuantity, price = 12.5, currencyCode = 'USD') {
  const game = await prisma.game.create({
    data: { rawgId: randomInt(-2147483648, -10000), title: 'Commerce fixture' },
  });
  const sku = await syntheticSku(prisma, game.id, {
    code: `test-${game.id}`,
    editionName: 'Test edition',
    platform: await prisma.platform.findUniqueOrThrow({
      where: { code: 'fixture-pc' },
    }),
    store: await prisma.distributionStore.findUniqueOrThrow({
      where: { code: 'fixture-store' },
    }),
    amount: String(price),
    currencyCode,
    available: stockQuantity,
  });
  t.after(async () => {
    await prisma.$transaction([
      prisma.productPrice.delete({ where: { skuId: sku.id } }),
      prisma.inventory.delete({ where: { skuId: sku.id } }),
      prisma.productSKU.delete({ where: { id: sku.id } }),
      prisma.gameEdition.delete({ where: { id: sku.editionId } }),
      prisma.game.delete({ where: { id: game.id } }),
    ]);
  });
  return { ...game, skuId: sku.id };
}

async function stock(game) {
  return (
    await prisma.inventory.findUniqueOrThrow({ where: { skuId: game.skuId } })
  ).available;
}

function cleanupBuyers(t, ids) {
  t.after(async () => {
    await prisma.order.deleteMany({ where: { userId: { in: ids } } });
    await prisma.cart.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  });
}

async function buyer(ids, api = commerceApi) {
  const result = await request(
    registerOperation,
    {
      email: `commerce-${randomUUID()}@example.invalid`,
      password: randomUUID(),
    },
    undefined,
    {},
    api.url,
  );
  assert.equal(result.body.errors, undefined);
  const { id } = result.body.data.register.user;
  ids.push(id);
  return { id, cookie: result.cookie, url: api.url };
}

function checkoutArgs(cart, key = randomUUID()) {
  return { key, quote: cart.quote, phone: '+84 912 345 678' };
}

test('cart validates catalog, merges concurrent additions and enforces ownership and current sessions', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const game = await product(t, 10, 1.01);
  const soldOut = await product(t, 0);

  const a = await buyer(ids);
  const b = await buyer(ids);
  assert.equal(
    errorCode(await graphql('{ myCart { id } }')),
    'UNAUTHENTICATED',
  );
  for (const qty of [0, -1, 11]) {
    assert.equal(
      errorCode(await commerce(a, addOperation, { id: game.id, qty })),
      'BAD_USER_INPUT',
    );
  }
  assert.equal(
    errorCode(await commerce(a, addOperation, { id: randomUUID(), qty: 1 })),
    'NOT_FOUND',
  );
  assert.equal(
    errorCode(await commerce(a, addOperation, { id: soldOut.id, qty: 1 })),
    'OUT_OF_STOCK',
  );
  const adds = await Promise.all(
    Array.from({ length: 4 }, () =>
      commerce(a, addOperation, { id: game.id, qty: 1 }),
    ),
  );
  assert.ok(adds.every((result) => !result.errors));
  const cart = (await commerce(a, quoteOperation)).data.myCart;
  assert.deepEqual(
    cart.items.map((item) => [item.quantity, item.unitPrice, item.lineTotal]),
    [[4, 1.01, 4.04]],
  );
  assert.equal(cart.totalAmount, 4.04);
  assert.equal(await stock(game), 10);
  const line = cart.items[0].id;
  const update =
    'mutation($id: ID!, $qty: Int!) { updateCartQuantity(cartItemId: $id, quantity: $qty, expectedQuantity: 4) { items { quantity } } }';
  const remove =
    'mutation($id: ID!) { removeFromCart(cartItemId: $id) { items { id } } }';
  assert.equal(
    (
      await commerce(b, 'query($id: ID!) { cart(id: $id) { id } }', {
        id: cart.id,
      })
    ).data.cart,
    null,
  );
  assert.equal(
    errorCode(await commerce(b, update, { id: line, qty: 2 })),
    'NOT_FOUND',
  );
  assert.equal(errorCode(await commerce(b, remove, { id: line })), 'NOT_FOUND');
  assert.equal(
    errorCode(await commerce(b, addOperation, { id: game.id, qty: 1 }, a.id)),
    'UNAUTHENTICATED',
  );
  assert.equal(
    errorCode(await commerce(b, checkoutOperation, checkoutArgs(cart), a.id)),
    'UNAUTHENTICATED',
  );
  const competingUpdates = await Promise.all(
    [2, 3].map((qty) => commerce(a, update, { id: line, qty })),
  );
  const accepted = competingUpdates.filter(
    (result) => result.data?.updateCartQuantity,
  );
  assert.equal(accepted.length, 1);
  assert.equal(
    competingUpdates.filter((result) => errorCode(result) === 'CONFLICT')
      .length,
    1,
  );
  assert.equal(
    (await commerce(a, quoteOperation)).data.myCart.items[0].quantity,
    accepted[0].data.updateCartQuantity.items[0].quantity,
  );
  assert.deepEqual(
    (await commerce(a, remove, { id: line })).data.removeFromCart.items,
    [],
  );
  await commerce(a, addOperation, { id: game.id, qty: 1 });
  assert.deepEqual(
    (await commerce(a, 'mutation { clearCart { items { id } } }')).data
      .clearCart.items,
    [],
  );
  await prisma.user.update({ where: { id: a.id }, data: { isActive: false } });
  assert.equal(errorCode(await commerce(a, quoteOperation)), 'UNAUTHENTICATED');
  await prisma.user.update({ where: { id: b.id }, data: { role: 'UNKNOWN' } });
  assert.equal(errorCode(await commerce(b, quoteOperation)), 'UNAUTHENTICATED');
});

test('checkout revalidates quote and rolls back all lines when one stock update fails', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const games = [await product(t, 5), await product(t, 5)].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const owner = await buyer(ids);
  const empty = (await commerce(owner, quoteOperation)).data.myCart;
  assert.equal(
    errorCode(await commerce(owner, checkoutOperation, checkoutArgs(empty))),
    'BAD_USER_INPUT',
  );
  for (const game of games) {
    const added = await commerce(owner, addOperation, { id: game.id, qty: 1 });
    assert.equal(added.errors, undefined);
  }
  const original = (await commerce(owner, quoteOperation)).data.myCart;
  assert.equal(
    errorCode(
      await commerce(owner, checkoutOperation, {
        ...checkoutArgs(original),
        phone: '000000000',
      }),
    ),
    'BAD_USER_INPUT',
  );
  await prisma.productPrice.update({
    where: { skuId: games[0].skuId },
    data: { amount: '15.00' },
  });
  assert.equal(
    errorCode(await commerce(owner, checkoutOperation, checkoutArgs(original))),
    'PRICE_CHANGED',
  );
  const updated = (await commerce(owner, quoteOperation)).data.myCart;
  assert.equal(updated.totalAmount, 27.5);
  await prisma.inventory.update({
    where: { skuId: games[1].skuId },
    data: { available: 0 },
  });
  const attempt = checkoutArgs(updated);
  assert.equal(
    errorCode(await commerce(owner, checkoutOperation, attempt)),
    'OUT_OF_STOCK',
  );
  assert.equal(await stock(games[0]), 5);
  assert.equal(await prisma.order.count({ where: { userId: owner.id } }), 0);
  assert.equal(
    (await commerce(owner, quoteOperation)).data.myCart.items.length,
    2,
  );
  await prisma.inventory.update({
    where: { skuId: games[1].skuId },
    data: { available: 5 },
  });
  const committed = (await commerce(owner, checkoutOperation, attempt)).data
    .createOrder;
  assert.equal(committed.status, 'PENDING_PAYMENT');
  assert.equal(committed.totalAmount, 27.5);
  assert.deepEqual(committed.items, [
    { quantity: 1, price: 15 },
    { quantity: 1, price: 12.5 },
  ]);
  assert.equal(
    await prisma.payment.count({ where: { orderId: committed.id } }),
    0,
  );
});

test('checkout idempotency and concurrent cancellation/expiration release stock exactly once', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const game = await product(t, 5);

  const owner = await buyer(ids);
  const other = await buyer(ids);
  await commerce(owner, addOperation, { id: game.id, qty: 2 });
  const cart = (await commerce(owner, quoteOperation)).data.myCart;
  const args = checkoutArgs(cart);
  const responses = await Promise.all(
    Array.from({ length: 4 }, () => commerce(owner, checkoutOperation, args)),
  );
  const order = responses[0].data.createOrder;
  assert.equal(order.status, 'PENDING_PAYMENT');
  assert.ok(
    responses.every((result) => result.data.createOrder.id === order.id),
  );
  assert.equal(await prisma.order.count({ where: { userId: owner.id } }), 1);
  assert.equal(await stock(game), 3);
  assert.equal(
    errorCode(
      await commerce(owner, checkoutOperation, {
        ...args,
        phone: '+84 912 345 679',
      }),
    ),
    'CONFLICT',
  );
  assert.deepEqual(
    (await commerce(owner, quoteOperation)).data.myCart.items,
    [],
  );
  assert.equal(
    errorCode(await commerce(other, cancelOperation, { id: order.id })),
    'NOT_FOUND',
  );
  await prisma.order.update({
    where: { id: order.id },
    data: { reservationExpiresAt: new Date(0) },
  });
  const { execFile } = require('node:child_process');
  const { promisify } = require('node:util');
  const expireInNewProcess = () =>
    promisify(execFile)(process.execPath, [
      require.resolve('../src/services/expireOrders'),
    ]);
  const [cancelled] = await Promise.all([
    commerce(owner, cancelOperation, { id: order.id }),
    expireInNewProcess(),
    createOrderService(prisma).expire(),
  ]);
  assert.equal(cancelled.data.cancelOrder.status, 'PAYMENT_EXPIRED');
  assert.equal(
    (await commerce(owner, cancelOperation, { id: order.id })).data.cancelOrder
      .status,
    'PAYMENT_EXPIRED',
  );
  assert.equal(
    (await expireInNewProcess()).stdout.trim(),
    '{"event":"order.expiration_complete","count":0}',
  );
  assert.equal(await stock(game), 5);
  await commerce(owner, addOperation, { id: game.id, qty: 1 });
  const nextCart = (await commerce(owner, quoteOperation)).data.myCart;
  const next = (
    await commerce(owner, checkoutOperation, checkoutArgs(nextCart))
  ).data.createOrder;
  const cancels = await Promise.all([
    commerce(owner, cancelOperation, { id: next.id }),
    commerce(owner, cancelOperation, { id: next.id }),
  ]);
  assert.ok(
    cancels.every((result) => result.data.cancelOrder.status === 'CANCELLED'),
  );
  assert.equal(await stock(game), 5);
});

test('20 independent buyers compete for 5 units without overselling or orphan reservations', async (t) => {
  const api = await startServer({
    jwtSecret: process.env.JWT_SECRET,
    port: 0,
    origins: ['http://127.0.0.1:3001'],
  });
  t.after(() => api.stop());
  const ids = [];
  cleanupBuyers(t, ids);
  const game = await product(t, 5);
  const bcrypt = require('bcrypt');
  const password = randomUUID();
  const hash = await bcrypt.hash(password, 10);
  const owners = await Promise.all(
    Array.from({ length: 20 }, async () => {
      const user = await prisma.user.create({
        data: {
          email: `buyer-${randomUUID()}@example.invalid`,
          name: 'Synthetic buyer',
          password: hash,
        },
      });
      ids.push(user.id);
      return user;
    }),
  );
  const buyers = await Promise.all(
    owners.map(async (user) => {
      const login = await request(
        loginOperation,
        { email: user.email, password },
        undefined,
        {},
        api.url,
      );
      assert.equal(login.body.errors, undefined);
      const candidate = { id: user.id, cookie: login.cookie, url: api.url };
      assert.equal(
        (await commerce(candidate, addOperation, { id: game.id, qty: 1 }))
          .errors,
        undefined,
      );
      const cart = (await commerce(candidate, quoteOperation)).data.myCart;
      return { candidate, args: checkoutArgs(cart) };
    }),
  );
  const orders = await Promise.all(
    buyers.map(({ candidate, args }) =>
      commerce(candidate, checkoutOperation, args),
    ),
  );
  const successful = orders.filter((result) => result.data?.createOrder);
  const rejected = orders.filter(
    (result) => errorCode(result) === 'OUT_OF_STOCK',
  );
  const stored = await prisma.order.findMany({
    where: { userId: { in: ids } },
    include: { items: true },
  });
  const remaining = await stock(game);
  const reserved = stored.reduce(
    (total, order) =>
      total + order.items.reduce((sum, line) => sum + line.quantity, 0),
    0,
  );
  const duplicates =
    stored.length - new Set(stored.map((order) => order.userId)).size;
  const orphans = stored.filter(
    (order) => order.items.length !== 1 || !order.reservationExpiresAt,
  ).length;
  assert.deepEqual(
    [
      successful.length,
      rejected.length,
      reserved,
      remaining,
      duplicates,
      orphans,
    ],
    [5, 15, 5, 0, 0, 0],
  );
  assert.equal(await prisma.cartItem.count({ where: { gameId: game.id } }), 15);
  t.diagnostic(
    JSON.stringify({
      initialStock: 5,
      requests: 20,
      successful: successful.length,
      rejected: rejected.length,
      reserved,
      remaining,
      duplicates,
      orphans,
    }),
  );
});

test('PostgreSQL deadlock returns a controlled conflict and rolls back the losing write', async (t) => {
  const { transaction } = require('../src/services/commerce');
  const first = await product(t, 5);
  const second = await product(t, 5);
  let entered = 0;
  let unblock;
  const bothLocked = new Promise((resolve) => {
    unblock = resolve;
  });

  const competingWrite = (own, other) =>
    transaction(prisma, async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${own} FOR UPDATE`;
      entered += 1;
      if (entered === 2) unblock();
      await bothLocked;
      await tx.$queryRaw`SELECT id FROM "Game" WHERE id = ${other} FOR UPDATE`;
      await tx.inventory.updateMany({
        where: { sku: { gameId: own } },
        data: { available: { increment: 1 } },
      });
    });

  const results = await Promise.allSettled([
    competingWrite(first.id, second.id),
    competingWrite(second.id, first.id),
  ]);
  assert.equal(
    results.filter((result) => result.status === 'fulfilled').length,
    1,
  );
  assert.equal(
    results.find((result) => result.status === 'rejected')?.reason.code,
    'CONFLICT',
  );
  const stocks = await prisma.inventory.findMany({
    where: { skuId: { in: [first.skuId, second.skuId] } },
    orderBy: { available: 'asc' },
  });
  assert.deepEqual(
    stocks.map((inventory) => inventory.available),
    [5, 6],
  );
});

test('catalog and owner orders paginate without exposing a foreign order cursor', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const own = await buyer(ids, hardeningApi);
  const other = await buyer(ids, hardeningApi);
  const data = {
    customerName: 'Synthetic',
    customerPhone: 'fixture',
    totalAmount: 0,
  };
  const orderA = await prisma.order.create({
    data: { ...data, userId: own.id },
  });
  const orderB = await prisma.order.create({
    data: { ...data, userId: own.id },
  });
  const foreign = await prisma.order.create({
    data: { ...data, userId: other.id },
  });
  const page =
    'query($after:ID){orderHistory(first:1,after:$after){nextCursor items{id}}}';
  const first = (await commerce(own, page)).data.orderHistory;
  assert.ok(first.nextCursor);
  const last = (await commerce(own, page, { after: first.nextCursor })).data
    .orderHistory;
  assert.equal(last.nextCursor, null);
  assert.deepEqual(
    new Set([...first.items, ...last.items].map((item) => item.id)),
    new Set([orderA.id, orderB.id]),
  );
  assert.equal(
    errorCode(await commerce(own, page, { after: foreign.id })),
    'BAD_USER_INPUT',
  );
  assert.equal(
    errorCode(await graphql('{ games(first: 51) { id } }')),
    'BAD_USER_INPUT',
  );
  assert.equal(
    errorCode(await graphql('{ catalogPage(after:"bad"){nextCursor} }')),
    'BAD_USER_INPUT',
  );
  await product(t, 1);
  const catalog = (
    await graphql('{ catalogPage(first:1){nextCursor items{id} } }')
  ).data.catalogPage;
  assert.ok(catalog.nextCursor);
  const next = (
    await graphql(
      'query($after:ID){catalogPage(first:1,after:$after){items{id}}}',
      { after: catalog.nextCursor },
    )
  ).data.catalogPage;
  assert.notEqual(next.items[0].id, catalog.items[0].id);
});

test('owner reservation count and unit limits hold under concurrent checkout and replay', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const owner = await buyer(ids, hardeningApi);
  const bulkBuyer = await buyer(ids, hardeningApi);
  const game = await product(t, 10);
  const getAttempt = async () => {
    assert.equal(
      (await commerce(owner, addOperation, { id: game.id, qty: 1 })).errors,
      undefined,
    );
    return checkoutArgs((await commerce(owner, quoteOperation)).data.myCart);
  };
  const firstKey = await getAttempt();
  const accepted = await commerce(owner, checkoutOperation, firstKey);
  assert.ok(accepted.data.createOrder.id);
  assert.ok(
    (await commerce(owner, checkoutOperation, await getAttempt())).data
      .createOrder.id,
  );
  const next = await getAttempt();
  const raced = await Promise.all(
    Array.from({ length: 4 }, () =>
      commerce(owner, checkoutOperation, { ...next, key: randomUUID() }),
    ),
  );
  assert.equal(raced.filter((result) => result.data?.createOrder).length, 1);
  assert.equal(
    raced.filter((result) => errorCode(result) === 'RESERVATION_LIMIT').length,
    3,
  );
  assert.equal(
    (await commerce(owner, checkoutOperation, firstKey)).data.createOrder.id,
    accepted.data.createOrder.id,
  );
  assert.equal(await stock(game), 7);

  for (let i = 0; i < 5; i += 1) {
    const line = await product(t, 10);
    assert.equal(
      (await commerce(bulkBuyer, addOperation, { id: line.id, qty: 10 }))
        .errors,
      undefined,
    );
  }
  const fifty = (await commerce(bulkBuyer, quoteOperation)).data.myCart;
  assert.ok(
    (await commerce(bulkBuyer, checkoutOperation, checkoutArgs(fifty))).data
      .createOrder.id,
  );
  await commerce(bulkBuyer, addOperation, { id: game.id, qty: 1 });
  const extra = (await commerce(bulkBuyer, quoteOperation)).data.myCart;
  assert.equal(
    errorCode(
      await commerce(bulkBuyer, checkoutOperation, checkoutArgs(extra)),
    ),
    'RESERVATION_LIMIT',
  );
  assert.equal(
    (await commerce(bulkBuyer, quoteOperation)).data.myCart.items.length,
    1,
  );
});

test('checkout rate budget is enforced per account independently of an account header', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const own = await buyer(ids, hardeningApi);
  const other = await buyer(ids, hardeningApi);
  const empty = (await commerce(own, quoteOperation)).data.myCart;
  const variables = checkoutArgs(empty);
  await Promise.all(
    Array.from({ length: 12 }, async () => {
      assert.equal(
        errorCode(await commerce(own, checkoutOperation, variables)),
        'BAD_USER_INPUT',
      );
    }),
  );
  const over = await fetch(own.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://127.0.0.1:3001',
      Cookie: own.cookie,
      'X-GameHub-Account': own.id,
    },
    body: JSON.stringify({ query: checkoutOperation, variables }),
  });
  assert.equal(over.status, 429);
  assert.ok(Number(over.headers.get('Retry-After')) > 0);
  const secondEmpty = (await commerce(other, quoteOperation)).data.myCart;
  assert.equal(
    errorCode(
      await commerce(other, checkoutOperation, checkoutArgs(secondEmpty)),
    ),
    'BAD_USER_INPUT',
  );
});

test('session maintenance is bounded and preserves active and retained audit sessions', async (t) => {
  const { cleanupSessions } = require('../src/services/maintenance');
  const ids = [];
  cleanupBuyers(t, ids);
  const owner = await buyer(ids, hardeningApi);
  const now = Date.now();
  const old = new Date(now - 8 * 86_400_000);
  const recent = new Date(now - 86_400_000);
  function record(expiresAt, revokedAt) {
    return {
      digest: randomUUID().repeat(2),
      userId: owner.id,
      role: 'CUSTOMER',
      expiresAt,
      revokedAt,
    };
  }
  await prisma.authSession.createMany({
    data: [
      ...Array.from({ length: 251 }, (_, index) =>
        record(old, index % 2 ? old : null),
      ),
      record(recent, recent),
    ],
  });
  assert.equal(await cleanupSessions(prisma, { dryRun: true, now }), 250);
  assert.equal(
    await prisma.authSession.count({ where: { userId: owner.id } }),
    253,
  );
  assert.equal(await cleanupSessions(prisma, { now }), 250);
  assert.equal(await cleanupSessions(prisma, { now }), 1);
  assert.equal(await cleanupSessions(prisma, { now }), 0);
  assert.equal(
    await prisma.authSession.count({ where: { userId: owner.id } }),
    2,
  );
  assert.ok((await commerce(owner, quoteOperation)).data.myCart.id);
});

test('worker ticks drain multiple batches, share a heartbeat, and fail closed on database loss', async (t) => {
  const { execFile } = require('node:child_process');
  const { mkdtemp } = require('node:fs/promises');
  const { tmpdir } = require('node:os');
  const { join } = require('node:path');
  const { promisify } = require('node:util');
  const { workerHealthy } = require('../src/services/maintenance');
  const ids = [];
  cleanupBuyers(t, ids);
  const owner = await buyer(ids, hardeningApi);
  const game = await product(t, 0);
  const folder = await mkdtemp(join(tmpdir(), 'gamehub-tick-'));
  const heartbeatFile = join(folder, 'healthy');
  t.after(() => require('node:fs/promises').rm(folder, { recursive: true }));
  await Promise.all(
    Array.from({ length: 26 }, () =>
      prisma.order.create({
        data: {
          userId: owner.id,
          customerName: 'Synthetic',
          customerPhone: 'fixture',
          status: 'PENDING_PAYMENT',
          totalAmount: 1,
          idempotencyKey: randomUUID(),
          requestFingerprint: randomUUID(),
          reservationExpiresAt: new Date(0),
          items: {
            create: {
              gameId: game.id,
              skuId: game.skuId,
              quantity: 1,
              price: 1,
            },
          },
        },
      }),
    ),
  );
  const tick = (env = {}) =>
    promisify(execFile)(
      process.execPath,
      [require.resolve('../src/services/jobs'), 'tick'],
      {
        env: { ...process.env, GAMEHUB_HEARTBEAT_FILE: heartbeatFile, ...env },
        timeout: 15_000,
      },
    );
  assert.equal(await workerHealthy(heartbeatFile), false);
  const workers = await Promise.all([tick(), tick()]);
  const released = workers.reduce(
    (total, result) =>
      total +
      result.stdout
        .trim()
        .split('\n')
        .map(JSON.parse)
        .find((event) => event.event === 'maintenance.complete').released,
    0,
  );
  assert.equal(released, 26);
  assert.equal(await workerHealthy(heartbeatFile), true);
  assert.equal(await workerHealthy(heartbeatFile, Date.now() + 160_000), false);
  assert.equal(await stock(game), 26);
  assert.match((await tick()).stdout, /"released":0/);
  const cannotConnect = 'postgresql://127.0.0.1:1/gamehub_test';
  const failedHeartbeat = join(folder, 'failed');
  await assert.rejects(
    tick({
      DATABASE_URL: cannotConnect,
      GAMEHUB_HEARTBEAT_FILE: failedHeartbeat,
    }),
    { code: 1 },
  );
  assert.equal(await workerHealthy(failedHeartbeat), false);
});

test('production-style config sets secure cookies and only new checkout depends on worker health', async (t) => {
  const { mkdtemp, writeFile } = require('node:fs/promises');
  const { tmpdir } = require('node:os');
  const { join } = require('node:path');
  const ids = [];
  cleanupBuyers(t, ids);
  const game = await product(t, 4);
  const folder = await mkdtemp(join(tmpdir(), 'gamehub-commerce-'));
  const heartbeatFile = join(folder, 'worker');
  t.after(() => require('node:fs/promises').rm(folder, { recursive: true }));
  const origin = 'https://shop.example.invalid';
  const prod = await startServer({
    jwtSecret: process.env.JWT_SECRET,
    port: 0,
    origins: [origin],
    heartbeatFile,
    production: true,
  });
  t.after(prod.stop);
  assert.equal((await fetch(`${prod.baseUrl}/health/ready`)).status, 200);
  assert.equal((await fetch(`${prod.baseUrl}/health/commerce`)).status, 503);

  const registration = await request(
    registerOperation,
    {
      email: `secure-${randomUUID()}@example.invalid`,
      password: randomUUID(),
    },
    undefined,
    { Origin: origin },
    prod.url,
  );
  assert.match(
    registration.setCookie,
    /^__Host-gamehub_session=.*Path=\/;.*HttpOnly; Secure; SameSite=Strict/,
  );
  const { id } = registration.body.data.register.user;
  ids.push(id);
  const execute = async (query, variables) =>
    (
      await request(
        query,
        variables,
        registration.cookie,
        { Origin: origin, 'X-GameHub-Account': id },
        prod.url,
      )
    ).body;
  assert.equal(
    errorCode(await execute(addOperation, { id: game.id, qty: 1 })),
    undefined,
  );
  const args = checkoutArgs((await execute(quoteOperation)).data.myCart);
  assert.equal(
    errorCode(await execute(checkoutOperation, args)),
    'COMMERCE_UNAVAILABLE',
  );
  assert.equal(await prisma.order.count({ where: { userId: id } }), 0);
  await writeFile(heartbeatFile, String(Date.now()));
  assert.equal((await fetch(`${prod.baseUrl}/health/commerce`)).status, 200);
  const accepted = (await execute(checkoutOperation, args)).data.createOrder;
  await writeFile(heartbeatFile, String(Date.now() - 160_000));
  assert.equal(
    (await execute(checkoutOperation, args)).data.createOrder.id,
    accepted.id,
  );
  assert.equal(
    (await execute(cancelOperation, { id: accepted.id })).data.cancelOrder
      .status,
    'CANCELLED',
  );
});

test('checkout scopes money to verified catalog currency and versions quotes without trusting client totals', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const owner = await buyer(ids, hardeningApi);
  const usd = await product(t, 10, 0.1);
  const eur = await product(t, 10, 0.1, 'EUR');
  const unknown = await product(t, 10, 1.005, null);
  assert.equal(
    errorCode(await commerce(owner, addOperation, { id: unknown.id, qty: 1 })),
    'CURRENCY_UNAVAILABLE',
  );
  assert.equal(
    errorCode(await commerce(owner, addOperation, { id: usd.id, qty: 3 })),
    undefined,
  );
  assert.equal(
    errorCode(await commerce(owner, addOperation, { id: eur.id, qty: 1 })),
    'CURRENCY_MISMATCH',
  );
  const load =
    '{ myCart { id quote checkoutIssue totalMoney { amount currency verification } } }';
  const cart = (await commerce(owner, load)).data.myCart;
  assert.deepEqual(cart.totalMoney, {
    amount: '0.30',
    currency: 'USD',
    verification: 'VERIFIED_CURRENCY',
  });

  const legacy = await prisma.cartItem.create({
    data: {
      cartId: cart.id,
      gameId: unknown.id,
      skuId: unknown.skuId,
      quantity: 1,
    },
  });
  const blocked = (await commerce(owner, load)).data.myCart;
  assert.equal(blocked.totalMoney, null);
  assert.equal(blocked.checkoutIssue, 'CURRENCY_UNAVAILABLE');
  assert.equal(
    errorCode(await commerce(owner, checkoutOperation, checkoutArgs(blocked))),
    'CURRENCY_UNAVAILABLE',
  );
  assert.equal(await prisma.order.count({ where: { userId: owner.id } }), 0);
  assert.equal(await stock(usd), 10);

  await prisma.cartItem.delete({ where: { id: legacy.id } });
  await prisma.productPrice.update({
    where: { skuId: usd.skuId },
    data: { currencyCode: 'EUR' },
  });
  assert.equal(
    errorCode(await commerce(owner, checkoutOperation, checkoutArgs(cart))),
    'PRICE_CHANGED',
  );
  const updated = (await commerce(owner, load)).data.myCart;
  const ordered = (
    await commerce(owner, checkoutOperation, checkoutArgs(updated))
  ).data.createOrder;
  const row = await prisma.order.findUniqueOrThrow({
    where: { id: ordered.id },
    include: { items: true },
  });
  assert.equal(row.currencyCode, 'EUR');
  assert.equal(row.totalAmountExact.toFixed(2), '0.30');
  assert.equal(row.items[0].unitAmount.toFixed(2), '0.10');

  await prisma.productPrice.update({
    where: { skuId: usd.skuId },
    data: { amount: '0.50' },
  });
  const history = (
    await commerce(
      owner,
      '{ myOrders { totalMoney { amount currency } items { unitMoney { amount currency } } } }',
    )
  ).data.myOrders;
  assert.deepEqual(history[0], {
    totalMoney: { amount: '0.30', currency: 'EUR' },
    items: [{ unitMoney: { amount: '0.10', currency: 'EUR' } }],
  });
  await commerce(owner, cancelOperation, { id: ordered.id });
  assert.equal(await stock(usd), 10);
});

test('catalog SKU relations are bounded and independent variants keep immutable purchase evidence', async (t) => {
  const ids = [];
  cleanupBuyers(t, ids);
  const owner = await buyer(ids);
  const foreign = await buyer(ids);
  const catalog = (
    await graphql(`
      {
        gameByRawgId(rawgId: -1002) {
          id
          genres {
            id
          }
          developers {
            id
          }
          publishers {
            id
          }
          platforms {
            id
          }
          editions {
            id
            name
          }
          variants {
            id
            code
            checkoutIssue
            availability {
              inStock
            }
          }
        }
      }
    `)
  ).data.gameByRawgId;
  for (const field of ['genres', 'developers', 'publishers', 'platforms'])
    assert.equal(catalog[field].length, 2);
  assert.equal(catalog.editions.length, 6);
  const variant = (suffix) =>
    catalog.variants.find((sku) => sku.code === `fixture-sku-${suffix}`);
  const [a, b] = [variant('a'), variant('b')];
  assert.equal(variant('d'), undefined);
  const addSku = `mutation($id:ID!){addSkuToCart(skuId:$id,quantity:1){id items{id sku{id}}}}`;
  for (const [sku, error] of [
    [variant('c'), 'CURRENCY_UNAVAILABLE'],
    [variant('e'), 'OUT_OF_STOCK'],
    [variant('f'), 'PRODUCT_UNAVAILABLE'],
  ])
    assert.equal(
      errorCode(await commerce(owner, addSku, { id: sku.id })),
      error,
    );
  assert.equal(
    errorCode(await commerce(owner, addOperation, { id: catalog.id, qty: 1 })),
    'PRODUCT_UNAVAILABLE',
  );

  await commerce(owner, addSku, { id: a.id });
  const added = (await commerce(owner, addSku, { id: b.id })).data.addSkuToCart;
  assert.deepEqual(
    new Set(added.items.map((item) => item.sku.id)),
    new Set([a.id, b.id]),
  );
  const remove = 'mutation($id:ID!){removeFromCart(cartItemId:$id){id}}';
  assert.equal(
    errorCode(await commerce(foreign, remove, { id: added.items[0].id })),
    'NOT_FOUND',
  );

  const counts = () =>
    prisma.inventory
      .findMany({
        where: { skuId: { in: [a.id, b.id] } },
        orderBy: { skuId: 'asc' },
        select: { available: true },
      })
      .then((rows) => rows.map((row) => row.available));
  const before = await counts();
  const cart = (await commerce(owner, quoteOperation)).data.myCart;
  const args = checkoutArgs(cart);

  // Change status after quoting. The valid line must retain its inventory.
  const status = (value) =>
    prisma.productSKU.update({ where: { id: b.id }, data: { status: value } });
  try {
    await status('INACTIVE');
    assert.equal(
      errorCode(await commerce(owner, checkoutOperation, args)),
      'PRODUCT_UNAVAILABLE',
    );
    assert.deepEqual(await counts(), before);
    await status('ACTIVE');
    await prisma.$executeRaw`
      CREATE FUNCTION gamehub_test_fail_order_insert() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Synthetic post-reservation failure'; END;
      $$
    `;
    try {
      await prisma.$executeRaw`
        CREATE TRIGGER gamehub_test_fail_order_insert BEFORE INSERT ON "Order"
        FOR EACH ROW WHEN (NEW."customerName" = 'Synthetic rollback buyer')
        EXECUTE FUNCTION gamehub_test_fail_order_insert()
      `;
      const failed = await commerce(
        owner,
        checkoutOperation.replace('Fixture buyer', 'Synthetic rollback buyer'),
        args,
      );
      assert.equal(errorCode(failed), 'INTERNAL_SERVER_ERROR');
      assert.deepEqual(await counts(), before);
      assert.equal(
        await prisma.order.count({ where: { userId: owner.id } }),
        0,
      );
      assert.equal(
        (await commerce(owner, quoteOperation)).data.myCart.items.length,
        2,
      );
    } finally {
      await prisma.$executeRaw`DROP FUNCTION gamehub_test_fail_order_insert() CASCADE`;
    }
    const order = (await commerce(owner, checkoutOperation, args)).data
      .createOrder;
    assert.deepEqual(
      await counts(),
      before.map((available) => available - 1),
    );
    assert.equal(order.totalAmount, 32.49);

    const history =
      '{ myOrders(first:1) { items { purchaseSnapshot { gameTitle edition platform store skuCode } } } }';
    const expected = (await commerce(owner, history)).data.myOrders;
    assert.equal(expected[0].items.length, 2);
    assert.deepEqual(
      new Set(expected[0].items.map((line) => line.purchaseSnapshot.edition)),
      new Set(['Fixture Standard', 'Fixture Deluxe']),
    );
    const line = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: order.id },
    });
    await assert.rejects(
      prisma.orderItem.update({
        where: { id: line.id },
        data: { quantity: 2 },
      }),
    );
    const edition = await prisma.gameEdition.findFirstOrThrow({
      where: { skus: { some: { id: b.id } } },
    });
    try {
      await status('ARCHIVED');
      await prisma.gameEdition.update({
        where: { id: edition.id },
        data: { name: 'Renamed fixture' },
      });
      assert.deepEqual(
        (await commerce(owner, history)).data.myOrders,
        expected,
      );
      assert.equal(
        (await commerce(owner, checkoutOperation, args)).data.createOrder.id,
        order.id,
      );
      assert.equal(
        (await commerce(owner, cancelOperation, { id: order.id })).data
          .cancelOrder.status,
        'CANCELLED',
      );
      assert.deepEqual(await counts(), before);
    } finally {
      await prisma.gameEdition.update({
        where: { id: edition.id },
        data: { name: edition.name },
      });
    }
  } finally {
    await status('ACTIVE');
  }
});

test('database rejects duplicate credit and commercial identities and inconsistent SKU references', async () => {
  const sku = await prisma.productSKU.findUniqueOrThrow({
    where: { code: 'fixture-sku-a' },
  });
  const genre = await prisma.gameGenre.findFirstOrThrow({
    where: { gameId: sku.gameId },
  });
  await assert.rejects(prisma.gameGenre.create({ data: genre }), {
    code: 'P2002',
  });
  await assert.rejects(
    prisma.productSKU.create({
      data: {
        code: 'fixture-conflicting-identity',
        gameId: sku.gameId,
        editionId: sku.editionId,
        regionCode: sku.regionCode,
        platformId: sku.platformId,
        storeId: sku.storeId,
      },
    }),
    { code: 'P2002' },
  );
  const another = await prisma.game.findUniqueOrThrow({
    where: { rawgId: -1001 },
  });
  await assert.rejects(
    prisma.productSKU.create({
      data: {
        code: 'fixture-wrong-game',
        gameId: another.id,
        editionId: sku.editionId,
      },
    }),
    { code: 'P2003' },
  );
  await assert.rejects(
    prisma.inventory.update({
      where: { skuId: sku.id },
      data: { available: -1 },
    }),
  );
  const id = { sourceCode: 'rawg', externalId: `synthetic-${randomUUID()}` };
  await prisma.externalIdentifier.create({
    data: { ...id, gameId: sku.gameId, provenance: 'Synthetic regression' },
  });
  try {
    await assert.rejects(
      prisma.externalIdentifier.create({
        data: { ...id, gameId: another.id, provenance: 'Synthetic regression' },
      }),
      { code: 'P2002' },
    );
  } finally {
    await prisma.externalIdentifier.delete({
      where: { sourceCode_externalId: id },
    });
  }
});
