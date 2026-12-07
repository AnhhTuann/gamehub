const { AppError } = require('../shared/errors');
const { uuid } = require('../shared/validation');
const {
  assertQuantity,
  fingerprint,
  lockOwner,
  maxCartQuantity,
  priceMinor,
  transaction,
} = require('./commerce');

const include = {
  items: {
    include: { game: { include: { genre: true } } },
    orderBy: { gameId: 'asc' },
  },
};

function summarize(cart) {
  const items = cart.items.map((item) => {
    const unitMinor = priceMinor(item.game.price);
    return {
      ...item,
      unitPrice: unitMinor / 100,
      lineTotal: (unitMinor * item.quantity) / 100,
      unitMinor,
    };
  });
  const totalMinor = items.reduce(
    (total, item) => total + item.unitMinor * item.quantity,
    0,
  );
  const quote = fingerprint(
    items.map(({ gameId, quantity, unitMinor }) => [
      gameId,
      quantity,
      unitMinor,
    ]),
  );
  return { ...cart, items, totalAmount: totalMinor / 100, quote };
}

async function getCart(tx, userId) {
  const existing = await tx.cart.findUnique({ where: { userId }, include });
  return existing ?? tx.cart.create({ data: { userId }, include });
}

function createCartService(prisma) {
  function withCart(session, action) {
    return transaction(prisma, async (tx) => {
      await lockOwner(tx, session);
      return action(tx, await getCart(tx, session.userId));
    });
  }

  async function saveLine(tx, cart, game, quantity, current) {
    assertQuantity(quantity);
    if (quantity > game.stockQuantity)
      throw new AppError('OUT_OF_STOCK', 'Requested quantity is unavailable');
    const total = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    if (total - (current?.quantity ?? 0) + quantity > maxCartQuantity)
      throw new AppError('BAD_USER_INPUT', 'Cart allows at most 50 units');
    if (current)
      await tx.cartItem.update({
        where: { id: current.id },
        data: { quantity },
      });
    else
      await tx.cartItem.create({
        data: { cartId: cart.id, gameId: game.id, quantity },
      });
    return summarize(await getCart(tx, cart.userId));
  }

  function ownLine(cart, id) {
    const line = cart.items.find((item) => item.id === uuid(id));
    if (!line) throw new AppError('NOT_FOUND', 'Cart item not found');
    return line;
  }

  return {
    current: (session) => withCart(session, (_, cart) => summarize(cart)),
    byId: async (userId, id) => {
      const cart = await prisma.cart.findFirst({
        where: { id: uuid(id), userId },
        include,
      });
      return cart && summarize(cart);
    },
    add: (session, gameId, quantity) =>
      withCart(session, async (tx, cart) => {
        assertQuantity(quantity);
        const game = await tx.game.findUnique({ where: { id: uuid(gameId) } });
        if (!game) throw new AppError('NOT_FOUND', 'Catalog product not found');
        const current = cart.items.find((item) => item.gameId === game.id);
        return saveLine(
          tx,
          cart,
          game,
          (current?.quantity ?? 0) + quantity,
          current,
        );
      }),
    update: (session, id, quantity, expectedQuantity) =>
      withCart(session, async (tx, cart) => {
        const line = ownLine(cart, id);
        assertQuantity(expectedQuantity);
        if (line.quantity !== expectedQuantity)
          throw new AppError(
            'CONFLICT',
            'Cart quantity changed. Reload the cart and try again.',
          );
        return saveLine(tx, cart, line.game, quantity, line);
      }),
    remove: (session, id) =>
      withCart(session, async (tx, cart) => {
        await tx.cartItem.delete({ where: { id: ownLine(cart, id).id } });
        return summarize(await getCart(tx, cart.userId));
      }),
    clear: (session) =>
      withCart(session, async (tx, cart) => {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        return summarize({ ...cart, items: [] });
      }),
  };
}

module.exports = { createCartService, getCart, summarize };
