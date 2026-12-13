const { createDealFeed } = require('../modules/metadata/deals');
const { createAuthService } = require('../services/authService');
const { createAccount } = require('../modules/account');
const { loadListings } = require('../modules/listings');
const { createCatalog } = require('../modules/catalog');
const { authorize, can, commerceSession } = require('../security/policy');
const { uuid } = require('../shared/validation');
const { AppError } = require('../shared/errors');

const { moneyView } = require('../services/money');
const { saleIssue, skuMoney } = require('../services/sku');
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
  // One lazy relation batch per result page, shared by aliased fields.
  // Keep the cache on these result objects only, never across requests.
  const batches = new WeakMap();
  async function catalogPage(args, read = catalog.page) {
    const page = await read(args);
    const batch = { ids: page.items.map((game) => game.id), loads: new Map() };
    for (const game of page.items) batches.set(game, batch);
    return page;
  }

  async function related(game, relation, options, key = relation) {
    const batch = batches.get(game);
    if (!batch) {
      const row = await prisma.game.findUnique({
        where: { id: game.id },
        select: { [relation]: options },
      });
      return row?.[relation] ?? [];
    }
    if (!batch.loads.has(key)) {
      batch.loads.set(
        key,
        prisma.game
          .findMany({
            where: { id: { in: batch.ids } },
            select: { id: true, [relation]: options },
          })
          .then((rows) => new Map(rows.map((row) => [row.id, row[relation]]))),
      );
    }
    return (await batch.loads.get(key)).get(game.id) ?? [];
  }
  function displayMedia(game) {
    return related(game, 'media', {
      where: {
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

  async function listings(game, single = false) {
    const batch = batches.get(game) ?? { ids: [game.id], loads: new Map() };
    const key = single ? 'single' : 'variants';
    if (!batch.loads.has(key)) {
      batch.loads.set(key, loadListings(prisma, batch.ids, single));
    }
    return (await batch.loads.get(key)).get(game.id) ?? [];
  }

  const projections = new WeakMap();
  function singleListing(game) {
    if (!projections.has(game))
      projections.set(
        game,
        listings(game, true).then((rows) =>
          rows.length === 1 && !saleIssue(rows[0]) ? rows[0] : null,
        ),
      );
    return projections.get(game);
  }
  const metadata = (field) => async (game) =>
    (
      await related(game, field + 's', {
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
    CatalogSuggestion: {
      image: (game) => game.cover,
      metadataAttribution: (game) => (game.rawgId > 0 ? 'RAWG' : null),
    },
    Game: {
      genre: (game) => game.genre ?? null,
      priceMoney: async (game) => skuMoney(await singleListing(game)),
      purchasePrice: async (game) =>
        (await singleListing(game))?.price.amount.toNumber() ?? null,
      stockQuantity: async (game) =>
        (await singleListing(game))?.inventory.available ?? 0,
      genres: metadata('genre'),
      developers: metadata('developer'),
      publishers: metadata('publisher'),
      platforms: metadata('platform'),
      editions: (game) =>
        related(game, 'editions', { orderBy: { id: 'asc' }, take: 20 }),
      variants: (game) => listings(game),
      coverAttribution: (game) =>
        game.coverAttribution ?? game.media?.[0]?.attribution ?? null,
      image: (game) => game.cover ?? game.media?.[0]?.url ?? null,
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
      games: async (_, args) => (await catalogPage(args, catalog.legacy)).items,
      catalogSuggestions: (_, args) => catalog.suggestions(args),
      catalogFacets: (_, args) => catalog.facets(args),
      catalogPage: (_, args) => catalogPage(args),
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
