const { performance } = require('node:perf_hooks');
const { PrismaClient, Prisma } = require('@prisma/client');
const { createCatalog } = require('../src/modules/catalog');
const assert = require('node:assert/strict');
const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/gamehub_test');
assert.equal(url.search, '');
const db = new PrismaClient({ log: [{ level: 'query', emit: 'event' }] });
const catalog = createCatalog(db);
let queries = 0;
db.$on('query', () => queries++);

async function seed(n) {
  // Only allow an isolated synthetic benchmark cluster.
  assert.equal(
    await db.game.count({
      where: { NOT: { title: { startsWith: 'Synthetic D ' } } },
    }),
    0,
  );
  assert.equal(await db.user.count(), 0);
  const start = performance.now();
  await db.$transaction(
    async (tx) => {
      for (const [model, column] of [
        ['Genre', 'slug'],
        ['Developer'],
        ['Publisher'],
        ['Platform', 'code'],
        ['DistributionStore', 'code'],
      ]) {
        await tx.$executeRaw(Prisma.sql`INSERT INTO ${Prisma.raw('"' + model + '"')} (id,name${column ? Prisma.sql`,${Prisma.raw(column)}` : Prisma.empty})
        SELECT 'd-'||n,'Synthetic D '||n${column ? Prisma.sql`,'d-'||n` : Prisma.empty} FROM generate_series(0,9)n ON CONFLICT DO NOTHING`);
      }
      await tx.$executeRaw`CREATE TEMP TABLE sample ON COMMIT DROP AS SELECT n,md5('catalog-d-'||n)::uuid::text id FROM generate_series(1,${n}::int)n`;
      await tx.$executeRaw`INSERT INTO "Game"(id,title,released,rating,"createdAt")
    SELECT id,'Synthetic D '||CASE WHEN n%20=0 THEN 'Đảo Mây' ELSE 'Orbit '||n END,
      CASE WHEN n%3<>0 THEN (2000+n%25)||'-01-15' END,n%6,'2026-01-01'::timestamp FROM sample ON CONFLICT DO NOTHING`;
      for (const model of ['Genre', 'Developer', 'Publisher', 'Platform']) {
        const fk = model[0].toLowerCase() + model.slice(1) + 'Id';
        await tx.$executeRaw(Prisma.sql`INSERT INTO ${Prisma.raw('"Game' + model + '"')} ("gameId",${Prisma.raw('"' + fk + '"')})
        SELECT id,'d-'||((n+j)%10) FROM sample CROSS JOIN generate_series(0,1) j ON CONFLICT DO NOTHING`);
      }
      await tx.$executeRaw`CREATE TEMP TABLE variants ON COMMIT DROP AS SELECT *,id||'-'||j code FROM sample CROSS JOIN generate_series(1,3)j`;
      await tx.$executeRaw`INSERT INTO "GameEdition"(id,"gameId",code,name,verified) SELECT code,id,'edition-'||j,'Synthetic D edition '||j,true FROM variants ON CONFLICT DO NOTHING`;
      await tx.$executeRaw`INSERT INTO "ProductSKU"(id,code,"gameId","editionId","storeId","platformId",status,verified,"regionCode",activation)
      SELECT code,code,id,code,'d-'||j,'d-'||(n%10),(CASE WHEN j<3 THEN 'ACTIVE' WHEN n%2=0 THEN 'ARCHIVED' ELSE 'REVIEW_REQUIRED' END)::"CommercialStatus",j<3,'GLOBAL','Synthetic D' FROM variants ON CONFLICT DO NOTHING`;
      await tx.$executeRaw`INSERT INTO "ProductPrice"("skuId",amount,"currencyCode") SELECT code,(n%100)+j*0.01,CASE WHEN j=1 OR (j=2 AND n%2=0) THEN 'USD' WHEN j=2 THEN 'EUR' END FROM variants ON CONFLICT DO NOTHING`;
      await tx.$executeRaw`INSERT INTO "Inventory"("skuId",available) SELECT code,CASE WHEN j=1 THEN 10 ELSE 0 END FROM variants ON CONFLICT DO NOTHING`;
      await tx.$executeRaw`INSERT INTO "GameMedia"(id,"gameId",kind,url,verified,"displayAllowed",attribution)
      SELECT id,id,'COVER','https://example.invalid/synthetic',n%2=0,n%2=0,'Synthetic D' FROM sample ON CONFLICT DO NOTHING`;
    },
    { timeout: 60000 },
  );
  const seedMs = Math.round(performance.now() - start);
  assert.equal(await db.game.count(), n);
  await db.$executeRaw`ANALYZE`;
  const [stats] =
    await db.$queryRaw`SELECT sum(pg_indexes_size(relid))::int bytes FROM pg_stat_user_tables`;
  console.log(JSON.stringify({ n, seedMs, ...stats }));
}

async function main(n) {
  await seed(n);
  const after = (await catalog.page({})).nextCursor;
  const genreIds = ['d-1'],
    platformIds = ['d-1'],
    storeIds = ['d-1'],
    editionIds = [
      (
        await db.gameEdition.findFirst({
          where: { code: 'edition-1' },
          orderBy: { id: 'asc' },
        })
      ).id,
    ];
  const price = { currency: 'USD', minPrice: '1.01', maxPrice: '25.01' };
  const workloads = {
    one: { first: 1 },
    browse: {},
    fifty: { first: 50 },
    exact: { search: 'Synthetic D Orbit 1' },
    partial: { search: 'rbi' },
    prefix: { search: 'Synthetic D Or' },
    words: { search: 'orbit synthetic' },
    genre: { filter: { genreIds } },
    genres: { filter: { genreIds: ['d-1', 'd-2'] } },
    platform: { filter: { genreIds, platformIds } },
    credits: {
      filter: { genreIds, developerIds: genreIds, publisherIds: genreIds },
    },
    edition: { filter: { storeIds, editionIds } },
    price: { filter: price },
    available: { filter: { availableOnly: true } },
    combined: { filter: { ...price, availableOnly: true, storeIds } },
    next: { after },
    priceSort: { sort: 'PRICE_DESC', filter: { currency: 'USD' } },
    rank: { search: 'đảo', sort: 'RELEVANCE' },
    suggestions: { search: 'orbit' },
    facets: {},
    readers: {},
  };
  for (const [name, args] of Object.entries(workloads)) {
    const call = () =>
      name === 'facets'
        ? catalog.facets(args)
        : name === 'suggestions'
          ? catalog.suggestions(args)
          : catalog.page(args);
    const result = await call();
    assert.ok((result.items ?? result).length, name);
    if (name === 'exact') assert.equal(result.items[0].title, args.search);
    if (name === 'facets')
      assert.equal(result.find((r) => r.kind === 'availableOnly').count, n);
    const times = [];
    queries = 0;
    const sample = async () => {
      const start = performance.now();
      await call();
      times.push(performance.now() - start);
    };
    if (name === 'readers')
      await Promise.all(Array.from({ length: 20 }, sample));
    else for (let i = 0; i < 20; i++) await sample();
    times.sort((a, b) => a - b);
    console.log(
      [
        n,
        name,
        times.length,
        queries,
        times[9].toFixed(2),
        times[18].toFixed(2),
      ].join(' '),
    );
  }
}
assert.ok(['100', '1000', '10000'].includes(process.argv[2]));
main(Number(process.argv[2])).finally(() => db.$disconnect());
