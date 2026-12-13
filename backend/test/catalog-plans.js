const { PrismaClient, Prisma } = require('@prisma/client');
const { createCatalog } = require('../src/modules/catalog');
const { createResolvers } = require('../src/graphql/resolvers');
const assert = require('node:assert/strict');

const url = new URL(process.env.DATABASE_URL);
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.pathname, '/gamehub_test');
assert.equal(url.search, '');
const db = new PrismaClient({ log: [{ level: 'query', emit: 'event' }] });
let calls = 0;
db.$on('query', () => calls++);

async function measure() {
  assert.equal(
    await db.game.count({ where: { title: { startsWith: 'Synthetic D ' } } }),
    10000,
  );
  const { Query, Game } = createResolvers(db);
  for (const first of [1, 20, 50]) {
    calls = 0;
    const { items } = await Query.catalogPage(null, { first });
    assert.equal(items.length, first);
    const summary = calls;
    await Promise.all(
      items.map(async (row) => {
        const [
          genres,
          developers,
          publishers,
          platforms,
          editions,
          variants,
          media,
          price,
        ] = await Promise.all(
          [
            'genres',
            'developers',
            'publishers',
            'platforms',
            'editions',
            'variants',
            'media',
            'priceMoney',
          ].map((name) => Game[name](row)),
        );
        for (const list of [genres, developers, publishers, platforms])
          assert.equal(list.length, 2);
        assert.equal(editions.length, 3);
        assert.ok(variants.length >= 2);
        assert.ok(variants.every((s) => s.status !== 'ARCHIVED'));
        assert.ok(media.every((m) => m.displayAllowed && m.verified));
        assert.equal(price.currency, null);
      }),
    );
    process.stdout.write(
      JSON.stringify({ first, summary, nested: calls }) + '\n',
    );
  }
  // Reuse the actual parameterized query, including commercial filters.
  const catalog = createCatalog({
    async $queryRaw(query) {
      const rows = await db.$queryRaw(
        Prisma.sql`EXPLAIN (ANALYZE, BUFFERS) ${query}`,
      );
      process.stdout.write(
        rows.map((row) => row['QUERY PLAN']).join('\n') + '\n',
      );
      return [];
    },
  });
  await catalog.page({ search: 'orbit synthetic' });
  await catalog.page({ filter: { genreIds: ['d-1'], platformIds: ['d-1'] } });
  await catalog.page({
    filter: {
      currency: 'USD',
      storeIds: ['d-1'],
      availableOnly: true,
      maxPrice: '25.01',
    },
    sort: 'PRICE_ASC',
  });
  await catalog.facets({});
}
measure().finally(() => db.$disconnect());
