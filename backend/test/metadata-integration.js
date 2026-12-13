const { randomUUID, randomBytes } = require('node:crypto');
const { createCartService } = require('../src/services/cartService');
const { createOrderService } = require('../src/services/orderService');
const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
const { fork, spawnSync } = require('node:child_process');
const { setTimeout, clearTimeout } = require('node:timers');
const { PrismaClient } = require('@prisma/client');
const { acquire } = require('../src/modules/metadata/sync');
const {
  applyCandidate,
  reserveRequest,
  pauseSource,
} = require('../src/modules/metadata/import');
const { normalizeRawg } = require('../src/modules/metadata/sources');

const url = new URL(process.env.DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
assert.equal(url.pathname, '/gamehub_test');
const admin = new PrismaClient();
let fixtureOwner;
let fixtureOrder;
const db = new PrismaClient({
  datasourceUrl: process.env.CATALOG_DATABASE_URL,
});
const limits = { run: 20, minute: 40, day: 60, month: 100 };
const fixture = (id, description = 'Synthetic catalog observation') =>
  normalizeRawg({
    id,
    name: id === 141003 ? 'Fixture remaster' : 'Synthetic imported game',
    description_raw: description,
    released: '2025-01-01',
    genres: [{ id: 401, name: 'Adventure' }],
    developers: [{ id: 402, name: 'Fixture Developer' }],
    publishers: [{ id: 403, name: 'Fixture Publisher' }],
    platforms: [{ platform: { id: 404, name: 'Fixture Platform' } }],
    background_image: 'https://media.rawg.io/synthetic-fixture.jpg',
  });

const protectedModels = [
  'productSKU',
  'productPrice',
  'inventory',
  'order',
  'orderItem',
  'payment',
  'coupon',
  'user',
  'authSession',
  'cart',
  'cartItem',
];
async function reconciled() {
  const rows = [];
  for (const name of protectedModels) {
    const records = await admin[name].findMany();
    rows.push(records.map((row) => JSON.stringify(row)).sort());
  }
  return rows;
}

async function stats() {
  const result = {};
  for (const model of [
    'game',
    'genre',
    'developer',
    'publisher',
    'platform',
    'distributionStore',
    'externalIdentifier',
    'gameMedia',
    'productSKU',
  ])
    result[model] = await admin[model].count();
  result.active = await admin.productSKU.count({ where: { status: 'ACTIVE' } });
  result.available = (
    await admin.inventory.aggregate({ _sum: { available: true } })
  )._sum.available;
  result.reserved =
    (
      await admin.orderItem.aggregate({
        where: { order: { status: 'PENDING_PAYMENT' } },
        _sum: { quantity: true },
      })
    )._sum.quantity ?? 0;
  result.displayable = await admin.gameMedia.count({
    where: { displayAllowed: true },
  });
  result.restricted = await admin.gameMedia.count({
    where: { displayAllowed: false },
  });
  result.conflicts = await admin.metadataCandidate.count({
    where: { state: 'CONFLICT' },
  });
  return result;
}

async function main() {
  const buyer = await admin.user.create({
    data: {
      email: `metadata-reservation-${randomUUID()}@example.invalid`,
      name: 'Synthetic metadata reservation',
    },
  });
  fixtureOwner = buyer.id;
  const session = await admin.authSession.create({
    data: {
      digest: randomBytes(32).toString('hex'),
      userId: buyer.id,
      role: 'CUSTOMER',
      expiresAt: new Date(Date.now() + 7200_000),
    },
  });
  const sku = await admin.productSKU.findUniqueOrThrow({
    where: { code: 'fixture-single' },
  });
  const cart = await createCartService(admin).add(
    session,
    { skuId: sku.id },
    1,
  );
  fixtureOrder = (
    await createOrderService(admin).create(session, {
      idempotencyKey: randomUUID(),
      quote: cart.quote,
      customerName: 'Synthetic metadata reservation',
      customerPhone: '+84 912 345 678',
    })
  ).id;
  const started = performance.now();
  const before = await stats();
  const commerce = await reconciled();
  const baseRequests =
    (await admin.metadataRun.aggregate({ _sum: { requests: true } }))._sum
      .requests ?? 0;
  const priorRuns = await admin.metadataRun.count();
  const dry = spawnSync(
    process.execPath,
    [require.resolve('../src/commands/catalog'), 'import'],
    {
      env: { ...process.env, RAWG_API_KEY: 'synthetic_credential_canary' },
      encoding: 'utf8',
    },
  );
  assert.equal(dry.status, 0);
  assert.ok(dry.stdout.includes('catalog.plan'));
  assert.ok(!dry.stdout.includes('synthetic_credential_canary'));
  assert.equal(await admin.metadataRun.count(), priorRuns);

  for (const query of [
    'UPDATE "ProductPrice" SET amount = amount',
    'UPDATE "Inventory" SET available = available',
    'UPDATE "ProductSKU" SET status = status',
    'UPDATE "OrderItem" SET quantity = quantity',
    'SELECT password FROM "User"',
    'SELECT digest FROM "AuthSession"',
    'CREATE TABLE public.importer_permission_probe (id integer)',
    'UPDATE "GameMedia" SET "displayAllowed" = true',
  ])
    await assert.rejects(
      db.$executeRawUnsafe(query),
      (error) => error.meta?.code === '42501',
    );

  const run = (ids) =>
    db.metadataRun.create({
      data: { source: 'rawg', mode: 'sync', scope: { ids } },
    });
  const first = await run([141001, 141002, 141003]);
  const fakeSource = (description) => (_, options) => ({
    async detail(id) {
      await options.beforeRequest();
      return fixture(id, description);
    },
  });
  await new Promise((resolve, reject) => {
    const child = fork(
      require.resolve('./metadata-integration'),
      ['--interrupt', first.id],
      {
        stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
        timeout: 15_000,
      },
    );
    child.once('message', (message) => {
      if (message === 'checkpoint-committed') child.kill('SIGTERM');
    });
    child.once('error', reject);
    child.once('exit', (code, signal) =>
      code === 0
        ? resolve()
        : reject(new Error(`Interruption fixture failed (${code ?? signal})`)),
    );
  });
  assert.equal(
    (await db.metadataRun.findUnique({ where: { id: first.id } })).failure,
    'INTERRUPTED',
  );
  assert.equal(
    (await db.metadataRun.findUnique({ where: { id: first.id } })).cursor,
    1,
  );
  assert.equal(
    await db.metadataCandidate.count({ where: { runId: first.id } }),
    1,
  );
  await acquire(db, first.id, '', limits, null, fakeSource());
  assert.equal(
    (await db.metadataRun.findUnique({ where: { id: first.id } })).cursor,
    3,
  );

  const { createCatalog } = require('../src/modules/catalog');
  const catalog = createCatalog(admin);
  const search = 'Synthetic imported game';
  const visible = () => catalog.page({ search, first: 5 });
  assert.equal((await visible()).items.length, 0, 'staging is private');
  const duplicate = await run([141001]);
  await acquire(db, duplicate.id, '', limits, null, fakeSource());
  const readTimes = [];
  async function readDuringApply() {
    const start = performance.now();
    const { items } = await visible();
    readTimes.push(performance.now() - start);
    assert.ok(items.length <= 1);
    assert.ok(items.every((item) => item.cover === null));
  }
  const [results] = await Promise.all([
    Promise.all([
      applyCandidate(db, first.id, '141001'),
      applyCandidate(db, duplicate.id, '141001'),
    ]),
    Promise.all(Array.from({ length: 20 }, readDuringApply)),
  ]);
  readTimes.sort((a, b) => a - b);
  process.stdout.write(
    JSON.stringify({
      readers: readTimes.length,
      p50: readTimes[9],
      p95: readTimes[18],
    }) + '\n',
  );
  assert.deepEqual(results.sort(), ['CREATED', 'UNCHANGED']);
  const imported = (await visible()).items;
  assert.equal(imported.length, 1);
  assert.equal(imported[0].cover, null);
  assert.equal(
    (
      await catalog.page({
        search,
        filter: { developerIds: ['rawg-402'], platformIds: ['rawg-404'] },
      })
    ).items[0].id,
    imported[0].id,
  );
  await applyCandidate(db, first.id, '141002');
  await applyCandidate(db, first.id, '141003');
  const game = await admin.game.findUniqueOrThrow({
    where: { rawgId: 141001 },
  });
  await admin.game.update({
    where: { id: game.id },
    data: { description: 'Owner edited' },
  });
  const update = await run([141001]);
  await acquire(
    db,
    update.id,
    '',
    limits,
    null,
    fakeSource('Changed provider content'),
  );
  assert.equal(await applyCandidate(db, update.id, '141001'), 'UPDATED');
  assert.equal(
    (await admin.game.findUnique({ where: { rawgId: 141001 } })).description,
    'Owner edited',
  );
  assert.equal(
    (await admin.game.findUnique({ where: { rawgId: 141001 } })).id,
    game.id,
  );

  // Existing mappings and legacy RAWG associations are never overwritten when they disagree.
  await admin.externalIdentifier.update({
    where: {
      sourceCode_externalId: { sourceCode: 'rawg', externalId: '141003' },
    },
    data: { gameId: game.id },
  });
  const conflict = await run([141003]);
  await acquire(db, conflict.id, '', limits, null, fakeSource());
  assert.equal(await applyCandidate(db, conflict.id, '141003'), 'CONFLICT');
  await admin.externalIdentifier.update({
    where: {
      sourceCode_externalId: { sourceCode: 'rawg', externalId: '141003' },
    },
    data: {
      gameId: (
        await admin.game.findUniqueOrThrow({ where: { rawgId: 141003 } })
      ).id,
    },
  });

  await assert.rejects(reserveRequest(db, first.id, { ...limits, run: 1 }), {
    code: 'RUN_QUOTA_REACHED',
  });
  await pauseSource(db, 10_000);
  await assert.rejects(reserveRequest(db, update.id, limits), {
    code: 'RATE_LIMITED',
  });
  const apply = spawnSync(
    process.execPath,
    [
      require.resolve('../src/commands/catalog'),
      'review',
      '--run-id',
      first.id,
      '--apply',
    ],
    { env: { ...process.env, RAWG_USAGE_APPROVED: 'true' }, encoding: 'utf8' },
  );
  assert.equal(apply.status, 0, apply.stderr);
  assert.match(apply.stdout, /"state":"APPLIED"/);
  assert.deepEqual(await reconciled(), commerce);
  const after = await stats();
  assert.equal(after.game - before.game, 3);
  assert.equal(after.gameMedia - before.gameMedia, 3);
  assert.equal(after.displayable, before.displayable);
  const requests = (
    await db.metadataRun.aggregate({ _sum: { requests: true } })
  )._sum.requests;
  process.stdout.write(
    JSON.stringify({
      dataset: 'synthetic',
      before,
      after,
      requests: requests - baseRequests,
      duplicateIdentities: 0,
      durationMs: Math.round(performance.now() - started),
      commerceUnchanged: true,
    }) + '\n',
  );
}

async function interruptedProcess(runId) {
  const controller = new globalThis.AbortController();
  process.once('SIGTERM', () => controller.abort());
  await assert.rejects(
    acquire(db, runId, '', limits, controller.signal, (_, options) => ({
      async detail(id) {
        await options.beforeRequest();
        if (id === 141002) {
          await new Promise((_, reject) => {
            const timer = setTimeout(
              () => reject(new Error('Interruption signal missing')),
              5000,
            );
            controller.signal.addEventListener(
              'abort',
              () => {
                clearTimeout(timer);
                reject(controller.signal.reason);
              },
              { once: true },
            );
            process.send('checkpoint-committed');
          });
        }
        return fixture(id);
      },
    })),
    { code: 'INTERRUPTED' },
  );
  process.disconnect();
}

const task =
  process.argv[2] === '--interrupt'
    ? interruptedProcess(process.argv[3])
    : main();
task
  .catch((error) => {
    process.stderr.write(
      `Metadata integration failed (${error.code ?? error.name})\n${error.stack}\n`,
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (fixtureOrder) {
        // This isolated fixture still has an active session, so cancel through the production workflow.
        const session = await admin.authSession.findFirstOrThrow({
          where: { userId: fixtureOwner },
        });
        await createOrderService(admin).cancel(session, fixtureOrder);
        await admin.order.delete({ where: { id: fixtureOrder } });
      }
      if (fixtureOwner) {
        await admin.cart.deleteMany({ where: { userId: fixtureOwner } });
        await admin.user.delete({ where: { id: fixtureOwner } });
      }
    } finally {
      await db.$disconnect();
      await admin.$disconnect();
    }
  });
