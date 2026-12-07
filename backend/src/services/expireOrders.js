const { PrismaClient } = require('@prisma/client');
const { createOrderService } = require('./orderService');
require('../config');

async function main() {
  const prisma = new PrismaClient();
  try {
    const orders = createOrderService(prisma);
    let total = 0;
    let batch;
    do {
      batch = await orders.expire();
      total += batch;
    } while (batch > 0);
    console.info(
      JSON.stringify({ event: 'order.expiration_complete', count: total }),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error(JSON.stringify({ event: 'order.expiration_failed' }));
  process.exitCode = 1;
});
