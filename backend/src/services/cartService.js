const { AppError } = require('../shared/errors');
const { add, multiply, normalize, serialize } = require('./money');
const { saleIssue, sellableUnit, skuInclude, skuMoney } = require('./sku');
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
    include: {
      game: { include: { genre: true } },
      sku: { include: skuInclude },
    },
    orderBy: [{ skuId: 'asc' }, { id: 'asc' }],
  },
};

function summarize(cart) {
  let total = null;
  let checkoutIssue = null;
  const items = cart.items.map((item) => {
    const unitMoney = skuMoney(item.sku);
    const issue = saleIssue(item.sku);
    const unit = unitMoney.currency
      ? normalize(item.sku.price.amount, unitMoney.currency)
      : null;
    const line = unit && multiply(unit, item.quantity);
    if (issue) checkoutIssue ??= issue;
    else if (item.quantity > item.sku.inventory.available)
      checkoutIssue ??= 'OUT_OF_STOCK';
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
    'sku-money-v3',
    items.map(({ skuId, quantity, unitMoney }) => [
      skuId,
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

  async function saveLine(tx, cart, sku, quantity, current) {
    assertQuantity(quantity);
    sellableUnit(sku);
    if (quantity > sku.inventory.available)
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
        data: { cartId: cart.id, gameId: sku.gameId, skuId: sku.id, quantity },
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
    add: (session, { skuId, gameId }, quantity) =>
      withCart(session, async (tx, cart) => {
        assertQuantity(quantity);
        let sku;
        if (skuId != null) {
          sku = await tx.productSKU.findUnique({
            where: { id: uuid(skuId) },
            include: skuInclude,
          });
          if (!sku)
            throw new AppError('NOT_FOUND', 'Catalog product not found');
        } else {
          // The legacy mutation may resolve a Game only when it has a single active variant.
          const candidates = await tx.productSKU.findMany({
            where: { gameId: uuid(gameId), status: 'ACTIVE' },
            orderBy: { id: 'asc' },
            take: 2,
            include: skuInclude,
          });
          if (
            !candidates.length &&
            !(await tx.game.findUnique({
              where: { id: gameId },
              select: { id: true },
            }))
          )
            throw new AppError('NOT_FOUND', 'Catalog product not found');
          if (candidates.length !== 1)
            throw new AppError(
              'PRODUCT_UNAVAILABLE',
              'Select a SKU from the game detail',
            );
          [sku] = candidates;
        }
        const unit = sellableUnit(sku);
        if (
          cart.items.some((item) => {
            const currency = skuMoney(item.sku).currency;
            return currency && currency !== unit.currency;
          })
        )
          throw new AppError(
            'CURRENCY_MISMATCH',
            'Products use different currencies',
          );
        const current = cart.items.find((item) => item.skuId === sku.id);
        return saveLine(
          tx,
          cart,
          sku,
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
        return saveLine(tx, cart, line.sku, quantity, line);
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
