const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
const { randomInt, randomUUID } = require('node:crypto');
const { resolve } = require('node:path');

const target = URL.parse(process.env.DATABASE_URL || '');
if (
  !target ||
  !['127.0.0.1', 'localhost'].includes(target.hostname) ||
  target.pathname !== '/gamehub_test'
)
  throw new Error('Benchmark requires an isolated loopback gamehub_test');
const source = resolve(
  process.env.GAMEHUB_BENCH_SOURCE ?? resolve(__dirname, '..'),
);
const { PrismaClient } = require(
  resolve(source, 'node_modules/@prisma/client'),
);
const { startServer } = require(resolve(source, 'src'));
const { createOrderService } = require(
  resolve(source, 'src/services/orderService'),
);
const bcrypt = require(resolve(source, 'node_modules/bcrypt'));
const origin = 'http://127.0.0.1:3001';
const prisma = new PrismaClient({ log: [{ emit: 'event', level: 'query' }] });
const fixture = new PrismaClient();
const users = [];
const games = [];
const skus = new Map();
const legacy = !fixture.productSKU;
let queries = 0;
prisma.$on('query', () => {
  queries += 1;
});

const checkout =
  'mutation($quote: String!, $key: ID!) { createOrder(quote: $quote, idempotencyKey: $key, customerName: "Benchmark buyer", customerPhone: "+84 912 345 678") { id } }';
const cart = '{ myCart { quote items { id quantity } } }';
const cancel = 'mutation($id: ID!) { cancelOrder(id: $id) { id status } }';

async function main() {
  const logger = { info() {}, warn() {}, error() {} };
  const api = await startServer(
    { port: 0, origins: [origin], jwtSecret: process.env.JWT_SECRET },
    { prisma, logger },
  );
  async function request(query, variables, buyer) {
    const response = await fetch(api.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(buyer
          ? { Cookie: buyer.cookie, 'X-GameHub-Account': buyer.id }
          : {}),
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = await response.json();
    return {
      data: body.data,
      code: body.errors?.[0]?.extensions.code,
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }

  async function measure(name, requests, businessCodes = []) {
    const before = queries;
    const results = await Promise.all(
      requests.map(async (request) => {
        const start = performance.now();
        const result = await request();
        return { ...result, ms: performance.now() - start };
      }),
    );
    const ordered = results.map((r) => r.ms).sort((a, b) => a - b);
    const percentile = (p) =>
      Number(ordered[Math.ceil(ordered.length * p) - 1].toFixed(2));
    const failures = results.filter((r) => r.code);
    const unexpected = failures.filter((r) => !businessCodes.includes(r.code));
    process.stdout.write(
      JSON.stringify({
        name,
        requests: results.length,
        successful: results.length - failures.length,
        rejected: failures.length - unexpected.length,
        unexpected: unexpected.length,
        p50: percentile(0.5),
        p95: percentile(0.95),
        dbEvents: queries - before,
        automaticRetries: 0,
      }) + '\n',
    );
    assert.deepEqual(unexpected, []);
    return results;
  }

  const prepare = async (buyer, gameId) => {
    assert.equal(
      (await request('mutation { clearCart { id } }', undefined, buyer)).code,
      undefined,
    );
    assert.equal(
      (
        await request(
          'mutation($id:ID!) { addToCart(gameId:$id,quantity:1){id} }',
          { id: gameId },
          buyer,
        )
      ).code,
      undefined,
    );
    return (await request(cart, undefined, buyer)).data.myCart;
  };

  const stock = async (id) =>
    legacy
      ? (await fixture.game.findUniqueOrThrow({ where: { id } })).stockQuantity
      : (
          await fixture.inventory.findUniqueOrThrow({
            where: { skuId: skus.get(id) },
          })
        ).available;
  let genre;
  let platform;
  let store;
  const game = async (stockQuantity) => {
    const { id } = await fixture.game.create({
      data: {
        rawgId: randomInt(-2147483648, -10000),
        title: 'Benchmark fixture',
        ...(legacy ? { stockQuantity, price: 12.5 } : {}),
        genreId: genre.id,
      },
    });
    games.push(id);
    if (!legacy) {
      const { syntheticSku } = require(resolve(source, 'src/services/seed'));
      const sku = await syntheticSku(fixture, id, {
        code: `bench-${id}`,
        editionName: 'Benchmark edition',
        platform,
        store,
        amount: '12.50',
        currencyCode: 'USD',
        available: stockQuantity,
      });
      skus.set(id, sku.id);
    }
    return id;
  };
  try {
    genre = await fixture.genre.create({
      data: { name: 'Synthetic benchmark genre', slug: randomUUID() },
    });
    if (!legacy) {
      const code = `bench-${randomUUID()}`;
      platform = await fixture.platform.create({
        data: { code, name: 'Benchmark platform' },
      });
      store = await fixture.distributionStore.create({
        data: { code, name: 'Benchmark store' },
      });
    }
    const shared = await game(5);
    const independent = await Promise.all(
      Array.from({ length: 20 }, () => game(1)),
    );
    const password = randomUUID();
    const hash = await bcrypt.hash(password, 10);
    const buyers = await Promise.all(
      independent.map(async () => {
        const user = await fixture.user.create({
          data: {
            email: `benchmark-${randomUUID()}@example.invalid`,
            name: 'Synthetic buyer',
            password: hash,
          },
        });
        users.push(user.id);
        const login = await request(
          'mutation($email:String!,$password:String!){login(email:$email,password:$password){user{id}}}',
          { email: user.email, password },
        );
        assert.ok(login.cookie);
        return { id: user.id, cookie: login.cookie };
      }),
    );

    const first = await Promise.all(
      buyers.map((buyer) => prepare(buyer, shared)),
    );
    const a = await measure(
      'A: shared stock',
      buyers.map(
        (buyer, i) => () =>
          request(
            checkout,
            { quote: first[i].quote, key: randomUUID() },
            buyer,
          ),
      ),
      ['OUT_OF_STOCK'],
    );
    assert.equal(a.filter((r) => !r.code).length, 5);
    assert.equal(await stock(shared), 0);

    const second = await Promise.all(
      buyers.map((buyer, i) => prepare(buyer, independent[i])),
    );
    const b = await measure(
      'B: distinct products',
      buyers.map(
        (buyer, i) => () =>
          request(
            checkout,
            { quote: second[i].quote, key: randomUUID() },
            buyer,
          ),
      ),
    );
    assert.ok(
      (await Promise.all(independent.map(stock))).every(
        (quantity) => quantity === 0,
      ),
    );

    const orderIds = b.map((r) => r.data.createOrder.id);
    await fixture.order.updateMany({
      where: { id: { in: orderIds.slice(0, 2) } },
      data: { reservationExpiresAt: new Date(0) },
    });
    const racedGame = await game(4);
    const racedCart = await prepare(buyers[2], racedGame);
    await measure('C: checkout, cancel and expiry', [
      () =>
        request(
          checkout,
          { quote: racedCart.quote, key: randomUUID() },
          buyers[2],
        ),
      () => request(cancel, { id: orderIds[0] }, buyers[0]),
      async () => ({ released: await createOrderService(prisma).expire() }),
    ]);
    assert.equal(await stock(independent[0]), 1);
    assert.equal(await stock(independent[1]), 1);
    assert.equal(await stock(racedGame), 3);

    const replayGame = await game(4);
    const replayCart = await prepare(buyers[0], replayGame);
    const body = { quote: replayCart.quote, key: randomUUID() };
    const d = await measure(
      'D: same idempotency key',
      Array.from({ length: 6 }, () => () => request(checkout, body, buyers[0])),
    );
    assert.equal(
      new Set(d.map((result) => result.data.createOrder.id)).size,
      1,
    );
    assert.equal(await stock(replayGame), 3);

    const adjustmentGame = await game(12);
    const adjustment = await prepare(buyers[1], adjustmentGame);
    const updates = await measure(
      'E: competing cart quantity updates',
      Array.from(
        { length: 10 },
        () => () =>
          request(
            'mutation($id:ID!) { updateCartQuantity(cartItemId:$id,quantity:2,expectedQuantity:1){id} }',
            { id: adjustment.items[0].id },
            buyers[1],
          ),
      ),
      ['CONFLICT'],
    );
    assert.equal(updates.filter((result) => !result.code).length, 1);

    await measure('Catalog genre query', [
      () => request('{ games { id genre { name } } }'),
    ]);
    await measure('Owner orders nested game and genre query', [
      () =>
        request(
          '{ myOrders { id items { game { id genre { name } } } } }',
          undefined,
          buyers[2],
        ),
    ]);
  } finally {
    await api.stop();
    await fixture.order.deleteMany({ where: { userId: { in: users } } });
    await fixture.cart.deleteMany({ where: { userId: { in: users } } });
    await fixture.user.deleteMany({ where: { id: { in: users } } });
    if (!legacy) {
      const skuId = { in: [...skus.values()] };
      await fixture.productPrice.deleteMany({ where: { skuId } });
      await fixture.inventory.deleteMany({ where: { skuId } });
      await fixture.productSKU.deleteMany({ where: { id: skuId } });
      await fixture.gameEdition.deleteMany({
        where: { gameId: { in: games } },
      });
      if (platform)
        await fixture.platform.delete({ where: { id: platform.id } });
      if (store)
        await fixture.distributionStore.delete({ where: { id: store.id } });
    }
    await fixture.game.deleteMany({ where: { id: { in: games } } });
    if (genre) await fixture.genre.delete({ where: { id: genre.id } });
    await fixture.$disconnect();
  }
}

main().catch((error) => {
  // Fixture data and credentials must stay out of benchmark logs.
  process.stderr.write(`Benchmark failed: ${error.name} ${error.code ?? ''}\n`);
  process.exitCode = 1;
});
