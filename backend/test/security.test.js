const assert = require('node:assert/strict');
const { connect } = require('node:net');
const { test } = require('node:test');
const { startServer } = require('../src');
const { readConfig } = require('../src/config');
const { createRateLimit } = require('../src/security/rateLimit');

const jwtSecret = 'a'.repeat(48);
const origin = 'https://shop.example.invalid';
const logger = { info() {}, warn() {}, error() {} };
const query = '{ games { id } }';

async function api(t, config = {}) {
  let reads = 0;
  const prisma = {
    $queryRaw: async () => {
      reads += 1;
      return [];
    },
    game: {
      findMany: async () => {
        reads += 1;
        return [];
      },
    },
    authSession: {
      findUnique: async () => {
        reads += 1;
        return null;
      },
    },
    $disconnect: async () => {},
  };
  const server = await startServer(
    { port: 0, origins: [origin], jwtSecret, ...config },
    { prisma, logger },
  );
  t.after(server.stop);
  return { ...server, reads: () => reads };
}

function post(server, body, headers) {
  return fetch(server.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

test('HTTP bounds reject unsupported transport and send API security headers', async (t) => {
  const server = await api(t);
  const response = await post(server, { query });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).data, { games: [] });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.equal(
    response.headers.get('cross-origin-resource-policy'),
    'same-site',
  );
  assert.match(
    response.headers.get('content-security-policy'),
    /default-src 'none'/,
  );
  assert.match(response.headers.get('permissions-policy'), /camera=\(\)/);
  assert.equal(response.headers.get('strict-transport-security'), null);
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.match(response.headers.get('x-request-id'), /^[a-f0-9-]+$/);
  assert.equal((await fetch(server.url)).status, 405);
  assert.equal(
    (await post(server, { query }, { 'Content-Type': 'text/plain' })).status,
    415,
  );
  assert.equal(
    (await post(server, { query }, { 'Content-Encoding': 'gzip' })).status,
    415,
  );
  assert.equal((await post(server, { query: 'x'.repeat(17_000) })).status, 413);
  assert.equal(server.reads(), 1);
});

test('oversized documents, alias and fragment expansion, root fanout and list cost fail before DB', async (t) => {
  const server = await api(t);
  const manyAliases = Array.from({ length: 13 }, (_, n) => `a${n}: id`).join(
    ' ',
  );
  const documents = [
    `{ games { ${manyAliases} } }`,
    '{ a: games { id } b: games { id } c: games { id } d: games { id } e: games { id } f: games { id } }',
    '{ games { ...Fan ...Fan } } fragment Fan on Game { a:id b:id c:id d:id e:id f:id g:id }',
    '{ games { ...Cycle } } fragment Cycle on Game { ...Cycle }',
    `{ ${'shop { '.repeat(10)} id ${'} '.repeat(10)} }`,
    '{ a: orderHistory { items { items { game { id title price image rating rawgId description stockQuantity } } } } b: orderHistory { items { items { game { id title price image rating rawgId description stockQuantity } } } } }',
    'mutation { a: logout b: logout }',
    'query A { games { id } } query B { games { id } }',
    `{ games { id } } # ${'x'.repeat(8200)}`,
    `{ games { ${'id '.repeat(1405)} } }`,
  ];
  for (const document of documents) {
    const response = await post(
      server,
      { query: document },
      { Origin: origin, Cookie: 'gamehub_session=' + '1'.repeat(64) },
    );
    assert.equal(response.status, 400);
    assert.equal(
      (await response.json()).errors[0].extensions.code,
      'GRAPHQL_LIMIT_EXCEEDED',
    );
  }
  assert.equal((await post(server, [{ query }])).status, 400);
  assert.equal(
    (await post(server, { query, operationName: 'Mismatch' })).status,
    400,
  );
  assert.equal(
    (await post(server, { query, variables: { list: Array(51).fill(1) } }))
      .status,
    400,
  );
  assert.equal(
    (await post(server, { query, variables: { text: 'a'.repeat(4200) } }))
      .status,
    400,
  );
  assert.equal(server.reads(), 0);
});

test('production rejects insecure configuration and disables introspection and landing page', async (t) => {
  const env = {
    JWT_SECRET: jwtSecret,
    DATABASE_URL: 'postgres://localhost/db',
    NODE_ENV: 'production',
  };
  assert.throws(() => readConfig(env));
  assert.throws(() => readConfig({ ...env, NODE_ENV: 'prod' }));
  assert.throws(() =>
    readConfig({
      ...env,
      DEV_ORIGINS: origin,
      GAMEHUB_HEARTBEAT_FILE: 'relative',
    }),
  );
  assert.throws(() =>
    readConfig({
      ...env,
      DEV_ORIGINS: origin,
      GAMEHUB_HEARTBEAT_FILE: '/tmp/gamehub.status',
      TRUST_LOOPBACK_PROXY: 'yes',
    }),
  );
  assert.equal(
    readConfig({
      ...env,
      DEV_ORIGINS: origin,
      GAMEHUB_HEARTBEAT_FILE: '/tmp/gamehub.status',
    }).production,
    true,
  );
  const server = await api(t, { production: true });
  const response = await post(server, {
    query: '{ __schema { queryType { name } } }',
  });
  assert.equal(response.status, 400);
  assert.equal(
    response.headers.get('strict-transport-security'),
    'max-age=31536000',
  );
  assert.equal(
    (await fetch(server.url, { headers: { Accept: 'text/html' } })).status,
    405,
  );
  assert.equal(server.reads(), 0);
});

test('origin is required for browser writes and CORS preflight stays credential-safe', async (t) => {
  const server = await api(t);
  for (const headers of [
    {},
    { Origin: 'null' },
    { Origin: 'https://outside.example.invalid' },
  ]) {
    for (const query of [
      'mutation { logout }',
      'mutation { login(email:"a@example.invalid",password:"x"){ user { id } } }',
      'mutation { createOrder(customerName:"A",customerPhone:"123456789",quote:"x",idempotencyKey:"x"){id} }',
    ]) {
      const response = await post(server, { query }, headers);
      assert.equal(response.status, 403);
      assert.equal(response.headers.get('access-control-allow-origin'), null);
    }
  }
  const response = await fetch(server.url, {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-gamehub-account',
    },
  });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), origin);
  assert.equal(
    response.headers.get('access-control-allow-credentials'),
    'true',
  );
  assert.equal(server.reads(), 0);
});

test('IP counters ignore forwarded spoofing by default and use only the closest trusted proxy hop', async (t) => {
  const direct = await api(t, { requestsPerMinute: 2 });
  for (const address of ['192.0.2.1', '2001:db8::1'])
    assert.equal(
      (await post(direct, { query }, { 'X-Forwarded-For': address })).status,
      200,
    );
  const denied = await post(
    direct,
    { query },
    { 'X-Forwarded-For': '192.0.2.2' },
  );
  assert.equal(denied.status, 429);
  assert.ok(Number(denied.headers.get('retry-after')) > 0);
  const proxied = await api(t, {
    trustLoopbackProxy: true,
    requestsPerMinute: 1,
  });
  assert.equal(
    (
      await post(
        proxied,
        { query },
        { 'X-Forwarded-For': '192.0.2.1, 2001:db8::2' },
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await post(
        proxied,
        { query },
        { 'X-Forwarded-For': '192.0.2.2, 2001:db8::2' },
      )
    ).status,
    429,
  );
  assert.equal(
    (await post(proxied, { query }, { 'X-Forwarded-For': '192.0.2.3' })).status,
    200,
  );
});

test('fixed windows bound weighted work and reclaim keys at the next minute', () => {
  let now = 0;
  const take = createRateLimit({ now: () => now, maxEntries: 1 });
  take('buyer', 4, 3);
  assert.throws(() => take('buyer', 4, 2), {
    code: 'TOO_MANY_REQUESTS',
    retryAfter: 60,
  });
  assert.throws(() => take('new', 4), { code: 'TOO_MANY_REQUESTS' });
  now = 61_000;
  take('new', 4, 4);
});

test('slow body is terminated and no DB call survives a disconnected upload', async (t) => {
  const server = await api(t, {
    requestTimeoutMs: 1100,
    headersTimeoutMs: 1000,
    maxActiveRequests: 1,
  });
  const address = new URL(server.url);
  const socket = connect(Number(address.port), address.hostname);
  const received = new Promise((resolve, reject) => {
    let data = '';
    socket.setTimeout(4500, () =>
      socket.destroy(new Error('Transport timeout was not enforced')),
    );
    socket.on('data', (chunk) => {
      data += chunk;
    });
    socket.on('end', () => resolve(data));
    socket.on('error', reject);
  });
  await new Promise((resolve) => socket.once('connect', resolve));
  socket.write(
    'POST /graphql HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{',
  );
  assert.match(await received, /^HTTP\/1\.1 408/);
  assert.equal(server.reads(), 0);
  assert.equal((await post(server, { query })).status, 200);
});

test('bounded order history accounts for Money selections and Apollo typenames without raising the cost ceiling', () => {
  const { inspectOperation } = require('../src/security/graphqlLimits');
  const document = (bounded) => `{ orderHistory(${bounded}) {
    __typename nextCursor items { __typename id status createdAt reservationExpiresAt itemCount
      totalMoney { __typename amount currency verification }
      items { __typename id quantity unitMoney { __typename amount currency verification } game { __typename title image } }
    }
  } }`;
  assert.ok(inspectOperation({ query: document('first:20') }).cost < 24000);
  assert.throws(() => inspectOperation({ query: document('first:50') }), {
    code: 'GRAPHQL_LIMIT_EXCEEDED',
  });
});

test('nested SKU variant and catalog metadata lists consume the existing cost budget', () => {
  const { inspectOperation } = require('../src/security/graphqlLimits');
  const sku =
    'variants { id code edition { id name verified } store { id code name } platform { id code name } price { money { amount currency verification } } availability { inStock } }';
  assert.doesNotThrow(() =>
    inspectOperation({ query: `{ game(id:"example") { ${sku} } }` }),
  );
  assert.throws(
    () => inspectOperation({ query: `{ games { ${sku} repeated: ${sku} } }` }),
    {
      code: 'GRAPHQL_LIMIT_EXCEEDED',
    },
  );
});
