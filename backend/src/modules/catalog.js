const { rawgId, uuid } = require('../shared/validation');
const { searchPage, facets, phrase } = require('./search');

const { page } = require('./pagination');

const include = {
  genre: true,
  media: {
    where: {
      kind: 'COVER',
      displayAllowed: true,
      verified: true,
      url: { startsWith: 'https://' },
    },
    orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
    select: { url: true, attribution: true },
    take: 1,
  },
};

function createCatalog(prisma) {
  return {
    // games returns a list without nextCursor. Keep its original UUID continuation.
    legacy: (args) => page(prisma.game, args, {}, include),
    page: (args) => searchPage(prisma, args),
    facets: (args) => facets(prisma, args),
    suggestions: async ({ search }) =>
      phrase(search).length < 2
        ? []
        : (await searchPage(prisma, { search, first: 6 })).items,
    byId: (id) => prisma.game.findUnique({ where: { id: uuid(id) }, include }),
    byRawgId: (id) =>
      prisma.game.findUnique({ where: { rawgId: rawgId(id) }, include }),
  };
}

module.exports = { createCatalog };
