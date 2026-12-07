const { createAuthService } = require('../services/authService');
const { createAccount } = require('../modules/account');
const { createCatalog } = require('../modules/catalog');
const { authorize, can, commerceSession } = require('../security/policy');
const { uuid } = require('../shared/validation');
const { AppError } = require('../shared/errors');

const { priceMinor } = require('../services/commerce');
const { createCartService } = require('../services/cartService');
const {
  createOrderService,
  publicOrderStatus,
} = require('../services/orderService');

function restricted(_, __, context) {
  context.audit('policy.denied');
  throw new AppError('FORBIDDEN', 'Operation is temporarily unavailable');
}

function createResolvers(prisma, sessions, limit, checkoutReady) {
  const auth = createAuthService(prisma, sessions, limit);
  const catalog = createCatalog(prisma);
  const account = createAccount(prisma);
  const carts = createCartService(prisma);
  const orders = createOrderService(prisma, checkoutReady);
  const itemGame = (item) => item.game ?? catalog.byId(item.gameId);

  return {
    Game: {
      genre: (game) => game.genre ?? null,
      purchasePrice: (game) => priceMinor(game.price) / 100,
      addedBy: () => null,
    },
    Order: {
      status: publicOrderStatus,
      itemCount: (order) => order._count?.items ?? order.items.length,
      items: (order, args) => account.lines(order, args),
      reservationExpiresAt: (order) =>
        order.reservationExpiresAt?.toISOString(),
    },
    OrderItem: { game: itemGame },
    CartItem: { game: itemGame },
    Query: {
      me: (_, __, { user }) => authorize(user, 'account.read.self'),
      sessionExpiresAt: (_, __, { session }) =>
        session?.expiresAt.toISOString() ?? null,
      canViewAdmin: (_, __, { user }) => can(user, 'admin.view'),
      games: async (_, args) => (await catalog.page(args)).items,
      catalogPage: (_, args) => catalog.page(args),
      game: (_, { id }) => catalog.byId(id),
      gameByRawgId: (_, { rawgId }) => catalog.byRawgId(rawgId),
      myCart: (_, __, context) =>
        carts.current(commerceSession(context, 'cart.read.self')),
      myOrders: async (_, args, { user }) =>
        (await account.orders(authorize(user, 'order.read.self').id, args))
          .items,
      orderHistory: (_, args, { user }) =>
        account.orders(authorize(user, 'order.read.self').id, args),
      user: (_, { id }, { user }) => {
        const owner = authorize(user, 'account.read.self');
        return owner.id === uuid(id) ? owner : null;
      },
      cart: (_, { id }, context) =>
        carts.byId(commerceSession(context, 'cart.read.self').userId, id),
      order: (_, { id }, { user }) => {
        const owner = authorize(user, 'order.read.self');
        return account.order(uuid(id), owner.id);
      },
      users: restricted,
      orders: restricted,
    },
    Mutation: {
      register: (_, args, context) => auth.register(args, context),
      login: (_, args, context) => auth.login(args, context),
      logout: (_, __, context) => {
        if (!context.browserOrigin)
          throw new AppError('FORBIDDEN', 'Browser origin required');
        if (context.accountMismatch)
          throw new AppError('UNAUTHENTICATED', 'Session account has changed');
        return sessions.revoke(context);
      },
      logoutAll: (_, __, context) => {
        authorize(context.user, 'session.manage.self');
        return sessions.revoke(context, true);
      },
      addToCart: (_, { gameId, quantity }, context) =>
        carts.add(
          commerceSession(context, 'cart.write.self'),
          gameId,
          quantity,
        ),
      removeFromCart: (_, { cartItemId }, context) =>
        carts.remove(commerceSession(context, 'cart.write.self'), cartItemId),
      updateCartQuantity: (
        _,
        { cartItemId, quantity, expectedQuantity },
        context,
      ) =>
        carts.update(
          commerceSession(context, 'cart.write.self'),
          cartItemId,
          quantity,
          expectedQuantity,
        ),
      clearCart: (_, __, context) =>
        carts.clear(commerceSession(context, 'cart.write.self')),
      createOrder: async (_, args, context) => {
        const result = await orders.create(
          commerceSession(context, 'order.create.self'),
          args,
        );
        context.audit('order.checkout_accepted');
        return result;
      },
      cancelOrder: async (_, { id }, context) => {
        const result = await orders.cancel(
          commerceSession(context, 'order.cancel.self'),
          id,
        );
        context.audit('order.cancel_accepted');
        return result;
      },
      updateOrderStatus: restricted,
      addGame: restricted,
    },
  };
}

module.exports = { createResolvers };
