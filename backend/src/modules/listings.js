const { Prisma } = require('@prisma/client');
const { skuInclude } = require('../services/sku');

// ProductSKU has no direct Game relation in Prisma. Bound the result per game
// before hydrating nested prices as Decimal, including the legacy two-row probe.
async function loadListings(prisma, ids, single) {
  const status = single
    ? Prisma.sql`status='ACTIVE'`
    : Prisma.sql`status IN ('ACTIVE','REVIEW_REQUIRED')`;
  const keys = await prisma.$queryRaw`
    SELECT chosen.id FROM "Game" g CROSS JOIN LATERAL (
      SELECT id FROM "ProductSKU" WHERE "gameId"=g.id AND ${status}
      ORDER BY status DESC,code LIMIT ${single ? 2 : 20}
    ) chosen WHERE g.id IN (${Prisma.join(ids)})`;
  const groups = new Map();
  if (keys.length) {
    const rows = await prisma.productSKU.findMany({
      where: {
        id: { in: keys.map((row) => row.id) },
        status: single ? 'ACTIVE' : { in: ['ACTIVE', 'REVIEW_REQUIRED'] },
      },
      include: skuInclude,
      orderBy: [{ status: 'desc' }, { code: 'asc' }],
    });
    for (const row of rows) {
      if (!groups.has(row.gameId)) groups.set(row.gameId, []);
      groups.get(row.gameId).push(row);
    }
  }
  return groups;
}

module.exports = { loadListings };
