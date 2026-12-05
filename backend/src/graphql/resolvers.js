const { createAuthService } = require('../services/authService');
const { createCartService } = require('../services/cartService');
const { createAccount } = require('../modules/account');
const { createCatalog } = require('../modules/catalog');
const { AppError } = require('../shared/errors');

function unavailable() {
  throw new AppError('NOT_FOUND', 'Operation is not implemented');
}

function restricted() {
  throw new AppError('FORBIDDEN', 'Operation is temporarily unavailable');
}

function createResolvers(prisma, jwtSecret) {
  const auth = createAuthService(prisma, jwtSecret);
  const cart = createCartService(prisma);
  const catalog = createCatalog(prisma);
  const account = createAccount(prisma);
  const itemGame = (item) => item.game ?? catalog.byId(item.gameId);

  return {
    Game: {
      genre: (game) =>
        game.genre ?? (game.genreId ? catalog.genre(game.genreId) : null),
      addedBy: () => null,
    },
    Order: {
      // Legacy SUCCESS predates payment verification. Preserve the original value in storage.
      status: (order) =>
        ['PENDING', 'FAILED'].includes(order.status)
          ? order.status
          : 'UNVERIFIED',
    },
    OrderItem: { game: itemGame },
    CartItem: { game: itemGame },
    Query: {
      me: (_, __, { user }) => account.requireActive(user),
      games: () => catalog.list(),
      game: (_, { id }) => catalog.byId(id),
      gameByRawgId: (_, { rawgId }) => catalog.byRawgId(rawgId),
      async myCart(_, __, { user }) {
        const owner = await account.requireActive(user);
        return cart.getOrCreateCart(owner.id);
      },
      async myOrders(_, __, { user }) {
        const owner = await account.requireActive(user);
        return account.orders(owner.id);
      },
      user: unavailable,
      cart: unavailable,
      order: unavailable,
      users: restricted,
      orders: restricted,
    },
    Mutation: {
      register: (_, args) => auth.register(args),
      login: (_, args) => auth.login(args),
      addToCart: restricted,
      removeFromCart: restricted,
      createOrder: restricted,
      updateOrderStatus: restricted,
      addGame: restricted,
    },
  };
}

module.exports = { createResolvers };
