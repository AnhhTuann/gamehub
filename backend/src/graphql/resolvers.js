const { createDealFeed } = require('../modules/metadata/deals');
const { createAuthService } = require('../services/authService');
const { createAccount } = require('../modules/account');
const { createCatalog } = require('../modules/catalog');
const { authorize, can, commerceSession } = require('../security/policy');
const { uuid } = require('../shared/validation');
const { AppError } = require('../shared/errors');

const { moneyView } = require('../services/money');
const { saleIssue, skuMoney, skuInclude } = require('../services/sku');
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
  const dealFeed = createDealFeed();
  function displayMedia(game) {
    return prisma.gameMedia.findMany({
      where: {
        gameId: game.id,
        displayAllowed: true,
        verified: true,
        url: { startsWith: 'https://' },
      },
      orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
      take: 20,
    });
  }
  const account = createAccount(prisma);
  const carts = createCartService(prisma);
  const orders = createOrderService(prisma, checkoutReady);
  const itemGame = (item) => item.game ?? catalog.byId(item.gameId);

  const projections = new WeakMap();
  function singleListing(game) {
    if (!projections.has(game))
      projections.set(
        game,
        prisma.productSKU
          .findMany({
            where: { gameId: game.id, status: 'ACTIVE' },
            take: 2,
            include: skuInclude,
          })
          .then((rows) =>
            rows.length === 1 && !saleIssue(rows[0]) ? rows[0] : null,
          ),
      );
    return projections.get(game);
  }
  const metadata = (model, field) => async (game) =>
    (
      await prisma[model].findMany({
        where: { gameId: game.id },
        orderBy: { [field + 'Id']: 'asc' },
        take: 20,
        select: { [field]: true },
      })
    ).map((row) => row[field]);

  return {
    ProductSKU: {
      price: (sku) => ({ money: skuMoney(sku) }),
      availability: (sku) => ({
        inStock: !saleIssue(sku) && sku.inventory.available > 0,
      }),
      checkoutIssue: saleIssue,
      activation: (sku) => (sku.verified ? sku.activation : null),
      regionCode: (sku) => (sku.verified ? sku.regionCode : null),
    },
    Game: {
      genre: (game) => game.genre ?? null,
      priceMoney: async (game) => skuMoney(await singleListing(game)),
      purchasePrice: async (game) =>
        (await singleListing(game))?.price.amount.toNumber() ?? null,
      stockQuantity: async (game) =>
        (await singleListing(game))?.inventory.available ?? 0,
      genres: metadata('gameGenre', 'genre'),
      developers: metadata('gameDeveloper', 'developer'),
      publishers: metadata('gamePublisher', 'publisher'),
      platforms: metadata('gamePlatform', 'platform'),
      editions: (game) =>
        prisma.gameEdition.findMany({
          where: { gameId: game.id },
          orderBy: { id: 'asc' },
          take: 20,
        }),
      variants: (game) =>
        prisma.productSKU.findMany({
          where: {
            gameId: game.id,
            status: { in: ['ACTIVE', 'REVIEW_REQUIRED'] },
          },
          orderBy: [{ status: 'desc' }, { code: 'asc' }],
          take: 20,
          include: skuInclude,
        }),
      image: (game) => game.media?.[0]?.url ?? null,
      media: (game) => displayMedia(game),
      metadataAttribution: (game) => (game.rawgId > 0 ? 'RAWG' : null),
      addedBy: () => null,
    },
    Order: {
      status: publicOrderStatus,
      itemCount: (order) => order._count?.items ?? order.items.length,
      totalAmount: (order) =>
        Number.isFinite(order.totalAmount) ? order.totalAmount : null,
      discount: (order) =>
        Number.isFinite(order.discount) ? order.discount : null,
      shippingFee: (order) =>
        Number.isFinite(order.shippingFee) ? order.shippingFee : null,
      totalMoney: (order) =>
        moneyView(
          order.totalAmountExact,
          order.totalAmount,
          order.currencyCode,
        ),
      discountMoney: (order) =>
        moneyView(order.discountExact, order.discount, order.currencyCode),
      shippingMoney: (order) =>
        moneyView(
          order.shippingFeeExact,
          order.shippingFee,
          order.currencyCode,
        ),
      items: async (order, args) =>
        (await account.lines(order, args)).map((item) => ({
          ...item,
          currencyCode: order.currencyCode,
        })),
      reservationExpiresAt: (order) =>
        order.reservationExpiresAt?.toISOString(),
    },
    OrderItem: {
      game: itemGame,
      price: (item) => (Number.isFinite(item.price) ? item.price : null),
      unitMoney: (item) =>
        moneyView(item.unitAmount, item.price, item.currencyCode),
    },
    CartItem: {
      game: itemGame,
      maxQuantity: (item) =>
        saleIssue(item.sku) ? 0 : Math.min(10, item.sku.inventory.available),
    },
    Query: {
      externalDeals: dealFeed,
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
          { gameId },
          quantity,
        ),
      addSkuToCart: (_, { skuId, quantity }, context) =>
        carts.add(
          commerceSession(context, 'cart.write.self'),
          { skuId },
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
