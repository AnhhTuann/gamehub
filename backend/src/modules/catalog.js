const { rawgId, text, uuid } = require('../shared/validation');
const { page } = require('./pagination');

const include = { genre: true };

function createCatalog(prisma) {
  return {
    page: (args) => {
      text(args.search, 'search', 120);
      const where = args.search?.trim()
        ? { title: { contains: args.search.trim(), mode: 'insensitive' } }
        : {};
      return page(prisma.game, args, where, include);
    },
    byId: (id) => prisma.game.findUnique({ where: { id: uuid(id) }, include }),
    byRawgId: (id) =>
      prisma.game.findUnique({ where: { rawgId: rawgId(id) }, include }),
  };
}

module.exports = { createCatalog };
