const assert = require('node:assert/strict');
const { createHash, createHmac } = require('node:crypto');
const { execFile } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { workerHealthy } = require('../src/services/maintenance');
const { promisify } = require('node:util');
const { PrismaClient } = require('@prisma/client');
const { startServer } = require('../src');

const origin = 'http://127.0.0.1:3001';
const owner = '00000000-0000-0000-0000-000000000101';
const game = '00000000-0000-0000-0000-000000000201';
const token = 'c'.repeat(64);
const legacyQuote = hash([[game, 2, 1250]]);
const args = {
  customerName: 'Legacy Buyer',
  customerPhone: '+84 912 345 678',
  idempotencyKey: '00000000-0000-0000-0000-000000000501',
  quote: legacyQuote,
};

function hash(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

const moneyV2Args = {
  ...args,
  idempotencyKey: '00000000-0000-0000-0000-000000000504',
  quote: hash(['money-v2', [[game, 1, '12.50', 'USD']]]),
};

function fixtureKeys() {
  const digest = createHmac('sha256', process.env.JWT_SECRET)
    .update(token)
    .digest('hex');
  const fingerprint = hash([
    legacyQuote,
    args.customerName,
    args.customerPhone,
  ]);
  const moneyV2Fingerprint = hash([
    moneyV2Args.quote,
    moneyV2Args.customerName,
    moneyV2Args.customerPhone,
  ]);
  process.stdout.write(`${digest}\n${fingerprint}\n${moneyV2Fingerprint}\n`);
}

async function verify() {
  const configured = new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost'].includes(configured.hostname));
  assert.equal(configured.pathname, '/gamehub_test_money');
  const db = new PrismaClient();
  const workerUrl = process.env.GAMEHUB_CATALOG_WORKER_URL;
  assert.ok(workerUrl);
  const workerDb = new PrismaClient({ datasourceUrl: workerUrl });
  const silent = { info() {}, warn() {}, error() {} };
  const boot = () =>
    startServer(
      { port: 0, origins: [origin], jwtSecret: process.env.JWT_SECRET },
      { logger: silent },
    );
  let server = await boot();
  const request = async (query, variables) =>
    (
      await fetch(server.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: origin,
          Cookie: `gamehub_session=${token}`,
          'X-GameHub-Account': owner,
        },
        body: JSON.stringify({ query, variables }),
      })
    ).json();
  const checkout =
    'mutation($customerName:String!,$customerPhone:String!,$idempotencyKey:ID!,$quote:String!){createOrder(customerName:$customerName,customerPhone:$customerPhone,idempotencyKey:$idempotencyKey,quote:$quote){id status reservationExpiresAt totalMoney{amount currency verification}}}';
  const orderId = '00000000-0000-0000-0000-000000000401';
  const stock = async () =>
    (
      await db.inventory.findFirstOrThrow({
        where: { sku: { legacyGameId: game } },
      })
    ).available;
  try {
    assert.equal(await stock(), 3);
    const before = (await request(checkout, args)).data.createOrder;
    assert.equal(before.id, orderId);
    assert.equal(before.status, 'PENDING_PAYMENT');
    assert.deepEqual(before.totalMoney, {
      amount: '25',
      currency: null,
      verification: 'UNKNOWN_CURRENCY',
    });
    await server.stop();
    server = await boot();
    assert.deepEqual((await request(checkout, args)).data.createOrder, before);
    const oldMoneyOrder = (await request(checkout, moneyV2Args)).data
      .createOrder;
    assert.equal(oldMoneyOrder.id, '00000000-0000-0000-0000-000000000404');
    assert.equal(oldMoneyOrder.status, 'CANCELLED');
    assert.equal(await db.order.count(), 5);
    assert.equal(await stock(), 3);
    const history = await request(
      '{ myOrders { id status totalMoney { amount currency } items { unitMoney { amount currency } } } }',
    );
    const historic = history.data.myOrders.find(
      (order) => order.status === 'UNVERIFIED',
    );
    assert.equal(historic.totalMoney.amount, '12.3456789012345');
    assert.equal(historic.items[0].unitMoney.amount, '12.4756789012345');
    const cancel = 'mutation($id:ID!){cancelOrder(id:$id){id status}}';
    assert.equal(
      (await request(cancel, { id: orderId })).data.cancelOrder.status,
      'CANCELLED',
    );
    assert.equal(
      (await request(cancel, { id: orderId })).data.cancelOrder.status,
      'CANCELLED',
    );
    assert.equal(await stock(), 5);
    const [permissions] = await workerDb.$queryRaw`
      SELECT has_column_privilege('"User"', 'password', 'SELECT') AS "readPassword",
        has_schema_privilege('public', 'CREATE') AS "createTable",
        has_column_privilege('"Game"', 'stockQuantity', 'UPDATE') AS "writeLegacyStock",
        has_column_privilege('"ProductPrice"', 'amount', 'UPDATE') AS "writePrice",
        has_column_privilege('"Inventory"', 'available', 'UPDATE') AS "writeInventory",
        has_column_privilege('"Order"', 'customerPhone', 'SELECT') AS "readPhone",
        has_any_column_privilege('"AuthSession"', 'UPDATE') AS "updateSessions"
    `;
    assert.deepEqual(permissions, {
      readPassword: false,
      createTable: false,
      writeLegacyStock: false,
      writePrice: false,
      writeInventory: true,
      readPhone: false,
      updateSessions: false,
    });
    const worker = () =>
      promisify(execFile)(
        process.execPath,
        [require.resolve('../src/services/expireOrders')],
        { env: { ...process.env, DATABASE_URL: workerUrl } },
      );
    assert.match((await worker()).stdout, /"count":1/);
    assert.match((await worker()).stdout, /"count":0/);
    const folder = await mkdtemp(join(tmpdir(), 'gamehub-catalog-worker-'));
    const heartbeat = join(folder, 'heartbeat');
    try {
      await db.authSession.create({
        data: {
          digest: 'f'.repeat(64),
          userId: owner,
          role: 'CUSTOMER',
          expiresAt: new Date(0),
        },
      });
      const tick = await promisify(execFile)(
        process.execPath,
        [require.resolve('../src/services/jobs'), 'tick'],
        {
          env: {
            ...process.env,
            DATABASE_URL: workerUrl,
            GAMEHUB_HEARTBEAT_FILE: heartbeat,
          },
        },
      );
      assert.match(tick.stdout, /"sessions":1/);
      assert.equal(await workerHealthy(heartbeat), true);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
    assert.equal(await stock(), 6);
    assert.equal(
      (await request(checkout, args)).data.createOrder.status,
      'CANCELLED',
    );
    await db.user.update({ where: { id: owner }, data: { role: 'STAFF' } });
    assert.equal(
      (await request('{ me { id } }')).errors[0].extensions.code,
      'UNAUTHENTICATED',
    );
    assert.equal(
      await db.authSession.count({ where: { revokedAt: { not: null } } }),
      2,
    );
    process.stdout.write(
      'Cross-version replay, cancellation, expiry, worker restart and session trigger verified\n',
    );
  } finally {
    await server.stop();
    await workerDb.$disconnect();
    await db.$disconnect();
  }
}

if (process.argv[2] === 'keys') fixtureKeys();
else
  verify().catch((error) => {
    process.stderr.write(`Upgrade verification failed: ${error.message}\n`);
    process.exitCode = 1;
  });
