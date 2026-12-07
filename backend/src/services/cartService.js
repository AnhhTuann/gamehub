const { AppError } = require('../shared/errors');
const {
  add,
  catalogMoney,
  multiply,
  normalize,
  serialize,
} = require('./money');
const { uuid } = require('../shared/validation');
const {
  assertQuantity,
  fingerprint,
  lockOwner,
  maxCartQuantity,
  transaction,
} = require('./commerce');

const include = {
  items: {
    include: { game: { include: { genre: true } } },
    orderBy: { gameId: 'asc' },
  },
};

function summarize(cart) {
  let total = null;
  let checkoutIssue = null;
  const items = cart.items.map((item) => {
    const unitMoney = catalogMoney(item.game);
    const unit = unitMoney.currency
      ? normalize(item.game.priceAmount, unitMoney.currency)
      : null;
    const line = unit && multiply(unit, item.quantity);
    if (!line) checkoutIssue = 'CURRENCY_UNAVAILABLE';
    else if (total && total.currency !== line.currency)
      checkoutIssue ??= 'CURRENCY_MISMATCH';
    else total = total ? add(total, line) : line;
    return {
      ...item,
      unit,
      unitMoney,
      lineMoney: line && serialize(line),
      unitPrice: unit && unit.amount.toNumber(),
      lineTotal: line && line.amount.toNumber(),
    };
  });
  if (checkoutIssue) total = null;
  const quote = fingerprint([
    'money-v2',
    items.map(({ gameId, quantity, unitMoney }) => [
      gameId,
      quantity,
      unitMoney.amount,
      unitMoney.currency,
    ]),
  ]);
  return {
    ...cart,
    items,
    total,
    quote,
    checkoutIssue,
    totalAmount: total?.amount.toNumber() ?? (items.length ? null : 0),
    totalMoney: total && serialize(total),
  };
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
        if (!catalogMoney(game).currency)
          throw new AppError(
            'CURRENCY_UNAVAILABLE',
            'Product currency is unavailable',
          );
        if (
          cart.items.some(
            (item) =>
              item.game.currencyCode &&
              item.game.currencyCode !== game.currencyCode,
          )
        )
          throw new AppError(
            'CURRENCY_MISMATCH',
            'Products use different currencies',
          );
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
