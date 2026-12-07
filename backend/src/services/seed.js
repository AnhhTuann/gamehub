require('../config');
const { PrismaClient } = require('@prisma/client');

async function main() {
  const url = URL.parse(process.env.DATABASE_URL || '');
  if (!url || !['localhost', '127.0.0.1'].includes(url.hostname) ||
      !['/gamehub_dev', '/gamehub_test'].includes(url.pathname)) {
    throw new Error('Seed requires the dedicated loopback gamehub_dev or gamehub_test database');
  }

  const prisma = new PrismaClient();
  try {
    await prisma.game.upsert({
      where: { rawgId: -1001 },
      update: {},
      create: { rawgId: -1001, title: 'GameHub development fixture', price: 12.5, priceAmount: '12.50', currencyCode: 'USD', stockQuantity: 10 },
    });
    console.log('Development catalog fixture is present');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => {
  console.error(JSON.stringify({ event: 'seed.failed', code: error.code ?? 'SEED_FAILED' }));
  process.exitCode = 1;
});
