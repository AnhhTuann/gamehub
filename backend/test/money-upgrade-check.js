const assert = require('node:assert/strict');
const { createHash, createHmac } = require('node:crypto');
const { execFile } = require('node:child_process');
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

function fixtureKeys() {
  const digest = createHmac('sha256', process.env.JWT_SECRET)
    .update(token)
    .digest('hex');
  const fingerprint = hash([
    legacyQuote,
    args.customerName,
    args.customerPhone,
  ]);
  process.stdout.write(`${digest}\n${fingerprint}\n`);
}

async function verify() {
  const configured = new URL(process.env.DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost'].includes(configured.hostname));
  assert.equal(configured.pathname, '/gamehub_test_money');
  const db = new PrismaClient();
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
    (await db.game.findUniqueOrThrow({ where: { id: game } })).stockQuantity;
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
    const worker = () =>
      promisify(execFile)(process.execPath, [
        require.resolve('../src/services/expireOrders'),
      ]);
    assert.match((await worker()).stdout, /"count":1/);
    assert.match((await worker()).stdout, /"count":0/);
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
    await db.$disconnect();
  }
}

if (process.argv[2] === 'keys') fixtureKeys();
else
  verify().catch((error) => {
    process.stderr.write(`Upgrade verification failed: ${error.message}\n`);
    process.exitCode = 1;
  });
