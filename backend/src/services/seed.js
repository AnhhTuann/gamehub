require('../config');
const { PrismaClient } = require('@prisma/client');

async function syntheticSku(tx, gameId, options) {
  const {
    code,
    editionName,
    platform,
    store,
    amount,
    currencyCode,
    available,
    status = 'ACTIVE',
    verified = true,
    regionCode = 'GLOBAL',
    legacy = false,
  } = options;
  const edition = await tx.gameEdition.upsert({
    where: { gameId_code: { gameId, code } },
    update: {},
    create: { gameId, code, name: editionName, verified },
  });
  return tx.productSKU.upsert({
    where: { code },
    update: {},
    create: {
      code,
      gameId,
      editionId: edition.id,
      status,
      verified,
      regionCode,
      legacyGameId: legacy ? gameId : null,
      activation: verified ? 'Synthetic activation information' : null,
      platformId: platform?.id,
      storeId: store?.id,
      price: { create: { amount, currencyCode } },
      inventory: { create: { available } },
    },
  });
}

async function seed(tx) {
  const fixture = async (rawgId, title) => {
    const existing = await tx.game.findUnique({ where: { rawgId } });
    if (existing && existing.title !== title)
      throw new Error('Synthetic namespace is occupied');
    return existing ?? tx.game.create({ data: { rawgId, title } });
  };
  const taxonomy = (model, code, name) =>
    tx[model].upsert({ where: { code }, create: { code, name }, update: {} });
  const pc = await taxonomy('platform', 'fixture-pc', 'Fixture PC');
  const console = await taxonomy(
    'platform',
    'fixture-console',
    'Fixture Console',
  );
  const store = await taxonomy(
    'distributionStore',
    'fixture-store',
    'Fixture Store',
  );
  const secondStore = await taxonomy(
    'distributionStore',
    'fixture-store-b',
    'Fixture Store B',
  );
  const single = await fixture(-1001, 'GameHub development fixture');
  const multiple = await fixture(-1002, 'GameHub multi-edition fixture');
  const transitional = await fixture(-1003, 'GameHub transitional fixture');

  for (const [index, name] of ['Fixture A', 'Fixture B'].entries()) {
    const id = `fixture-credit-${index}`;
    const genre = await tx.genre.upsert({
      where: { id },
      create: { id, name, slug: id },
      update: {},
    });
    const developer = await tx.developer.upsert({
      where: { id },
      create: { id, name },
      update: {},
    });
    const publisher = await tx.publisher.upsert({
      where: { id },
      create: { id, name },
      update: {},
    });
    const platform = [pc, console][index];
    for (const [model, field, target] of [
      ['gameGenre', 'genreId', genre],
      ['gameDeveloper', 'developerId', developer],
      ['gamePublisher', 'publisherId', publisher],
      ['gamePlatform', 'platformId', platform],
    ]) {
      const data = { gameId: multiple.id, [field]: target.id };
      await tx[model].upsert({
        where: { [`gameId_${field}`]: data },
        create: data,
        update: {},
      });
    }
  }

  const base = {
    platform: pc,
    store,
    amount: '12.50',
    currencyCode: 'USD',
    available: 10,
  };
  if (!(await tx.productSKU.findUnique({ where: { legacyGameId: single.id } })))
    await syntheticSku(tx, single.id, {
      ...base,
      code: 'fixture-single',
      editionName: 'Fixture Standard',
    });
  for (const entry of [
    { code: 'fixture-sku-a', editionName: 'Fixture Standard' },
    {
      code: 'fixture-sku-b',
      editionName: 'Fixture Deluxe',
      platform: console,
      store: secondStore,
      amount: '19.99',
    },
    {
      code: 'fixture-sku-c',
      editionName: 'Fixture Unknown Currency',
      currencyCode: null,
      status: 'REVIEW_REQUIRED',
    },
    {
      code: 'fixture-sku-d',
      editionName: 'Fixture Inactive',
      status: 'INACTIVE',
    },
    {
      code: 'fixture-sku-e',
      editionName: 'Fixture Out of Stock',
      available: 0,
    },
    {
      code: 'fixture-sku-f',
      editionName: 'Fixture Unknown Region',
      regionCode: null,
      status: 'REVIEW_REQUIRED',
      verified: false,
    },
  ])
    await syntheticSku(tx, multiple.id, { ...base, ...entry });
  await syntheticSku(tx, transitional.id, {
    code: 'fixture-legacy',
    legacy: true,
    verified: false,
    status: 'REVIEW_REQUIRED',
    regionCode: null,
    available: 3,
    amount: '4.50',
  });
}

async function main() {
  const url = URL.parse(process.env.DATABASE_URL || '');
  if (
    !url ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    !['/gamehub_dev', '/gamehub_test'].includes(url.pathname)
  )
    throw new Error('Seed requires loopback gamehub_dev or gamehub_test');
  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(seed, { timeout: 20_000 });
    process.stdout.write('Synthetic development catalog is present\n');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(
      JSON.stringify({
        event: 'seed.failed',
        code: error.code ?? 'SEED_FAILED',
      }),
    );
    process.exitCode = 1;
  });
}

module.exports = { syntheticSku };
