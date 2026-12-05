const { rawgId, uuid } = require('../shared/validation');

function createCatalog(prisma) {
  return {
    list: () => prisma.game.findMany({ orderBy: { createdAt: 'desc' } }),
    byId: (id) => prisma.game.findUnique({ where: { id: uuid(id) } }),
    byRawgId: (id) => prisma.game.findUnique({ where: { rawgId: rawgId(id) } }),
    genre: (id) => prisma.genre.findUnique({ where: { id } }),
  };
}

module.exports = { createCatalog };
