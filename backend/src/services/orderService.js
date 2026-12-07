const { AppError } = require('../shared/errors');
const { text, uuid } = require('../shared/validation');
const {
  assertQuantity,
  fingerprint,
  lockOwner,
  maxCartQuantity,
  transaction,
} = require('./commerce');
const { getCart, summarize } = require('./cartService');

const orderInclude = {
  items: {
    include: { game: { include: { genre: true } } },
    orderBy: [{ gameId: 'asc' }, { id: 'asc' }],
  },
};
const pending = 'PENDING_PAYMENT';
const expireBatchSize = 25;
const maxPendingOrders = 3;
const maxReservedUnits = 50;

async function lockInventory(tx) {
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(42107, 1)`;
}

async function release(tx, order, status) {
  await tx.order.update({ where: { id: order.id }, data: { status } });
  for (const item of order.items) {
    await tx.game.update({
      where: { id: item.gameId },
      data: { stockQuantity: { increment: item.quantity } },
    });
  }
}

function createOrderService(prisma, checkoutReady = async () => true) {
  return {
    async create(
      session,
      { idempotencyKey, quote, customerName, customerPhone },
    ) {
      uuid(idempotencyKey, 'idempotency key');
      idempotencyKey = idempotencyKey.toLowerCase();
      text(customerName, 'name', 120, true);
      text(customerPhone, 'phone', 32, true);
      customerName = customerName.trim();
      customerPhone = customerPhone.trim();
      const digits = customerPhone.replace(/\D/g, '');
      if (
        !/^\+?[\d ()-]+$/.test(customerPhone) ||
        !/^[0-9]{7,15}$/.test(digits) ||
        /^0+$/.test(digits)
      )
        throw new AppError('BAD_USER_INPUT', 'Invalid phone');
      if (!/^[a-f0-9]{64}$/.test(quote))
        throw new AppError('BAD_USER_INPUT', 'Invalid cart quote');
      const requestFingerprint = fingerprint([
        quote,
        customerName,
        customerPhone,
      ]);
      const userId = session.userId;
      return transaction(prisma, async (tx) => {
        await lockOwner(tx, session);
        const existing = await tx.order.findUnique({
          where: { userId_idempotencyKey: { userId, idempotencyKey } },
          include: orderInclude,
        });
        if (existing) {
          if (existing.requestFingerprint !== requestFingerprint)
            throw new AppError(
              'CONFLICT',
              'Idempotency key already used for different checkout details',
            );
          return existing;
        }
        if (!(await checkoutReady()))
          throw new AppError(
            'COMMERCE_UNAVAILABLE',
            'Checkout is temporarily unavailable',
          );
        await lockInventory(tx);
        const reservations = await tx.order.findMany({
          where: {
            userId,
            status: pending,
            reservationExpiresAt: { not: null },
          },
          take: maxPendingOrders,
          select: {
            items: { take: maxReservedUnits, select: { quantity: true } },
          },
        });
        if (reservations.length >= maxPendingOrders)
          throw new AppError(
            'RESERVATION_LIMIT',
            'Cancel an existing reservation or wait for expiration',
          );
        const cart = summarize(await getCart(tx, userId));
        if (!cart.items.length)
          throw new AppError('BAD_USER_INPUT', 'Cart is empty');
        if (cart.checkoutIssue)
          throw new AppError(
            cart.checkoutIssue,
            'Review the currencies of the products in your cart',
          );
        if (cart.quote !== quote)
          throw new AppError(
            'PRICE_CHANGED',
            'Cart changed. Review the current quantities and prices.',
          );
        const quantity = cart.items.reduce(
          (total, item) => total + item.quantity,
          0,
        );
        if (quantity > maxCartQuantity)
          throw new AppError('BAD_USER_INPUT', 'Cart allows at most 50 units');

        const reserved = reservations.reduce(
          (total, order) =>
            total + order.items.reduce((sum, item) => sum + item.quantity, 0),
          0,
        );
        if (reserved + quantity > maxReservedUnits)
          throw new AppError(
            'RESERVATION_LIMIT',
            'Cancel an existing reservation or wait for expiration',
          );
        for (const item of cart.items) {
          assertQuantity(item.quantity);
          const result = await tx.game.updateMany({
            where: {
              id: item.gameId,
              priceAmount: item.unit.amount,
              currencyCode: item.unit.currency,
              stockQuantity: { gte: item.quantity },
            },
            data: { stockQuantity: { decrement: item.quantity } },
          });
          if (!result.count) {
            const current = await tx.game.findUnique({
              where: { id: item.gameId },
              select: { priceAmount: true, currencyCode: true },
            });
            if (
              current &&
              (current.currencyCode !== item.unit.currency ||
                !current.priceAmount?.eq(item.unit.amount))
            )
              throw new AppError(
                'PRICE_CHANGED',
                'Catalog price changed. Review your cart.',
              );
            throw new AppError(
              'OUT_OF_STOCK',
              'Cart contains an unavailable quantity or product',
            );
          }
        }
        const order = await tx.order.create({
          data: {
            userId,
            idempotencyKey,
            requestFingerprint,
            customerName,
            customerPhone,
            status: pending,
            reservationExpiresAt: new Date(Date.now() + 15 * 60000),
            totalAmount: cart.total.amount.toNumber(),
            totalAmountExact: cart.total.amount,
            discountExact: '0',
            shippingFeeExact: '0',
            currencyCode: cart.total.currency,
            items: {
              create: cart.items.map(({ gameId, quantity, unit }) => ({
                gameId,
                quantity,
                price: unit.amount.toNumber(),
                unitAmount: unit.amount,
              })),
            },
          },
          include: orderInclude,
        });
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        return order;
      });
    },

    cancel(session, id) {
      return transaction(prisma, async (tx) => {
        await lockOwner(tx, session);
        await lockInventory(tx);
        const order = await tx.order.findFirst({
          where: { id: uuid(id), userId: session.userId },
          include: orderInclude,
        });
        if (!order) throw new AppError('NOT_FOUND', 'Order not found');
        if (
          ['CANCELLED', 'PAYMENT_EXPIRED'].includes(order.status) &&
          order.reservationExpiresAt
        )
          return order;
        if (order.status !== pending || !order.reservationExpiresAt)
          throw new AppError('CONFLICT', 'Order cannot be cancelled');
        const status =
          order.reservationExpiresAt <= new Date()
            ? 'PAYMENT_EXPIRED'
            : 'CANCELLED';
        await release(tx, order, status);
        return { ...order, status };
      });
    },

    expire() {
      return transaction(prisma, async (tx) => {
        await lockInventory(tx);
        const due = await tx.order.findMany({
          where: { status: pending, reservationExpiresAt: { lte: new Date() } },
          orderBy: { reservationExpiresAt: 'asc' },
          take: expireBatchSize,
          include: { items: true },
        });
        for (const order of due) await release(tx, order, 'PAYMENT_EXPIRED');
        return due.length;
      });
    },
  };
}

function publicOrderStatus(order) {
  if (
    order.reservationExpiresAt &&
    [pending, 'CANCELLED', 'PAYMENT_EXPIRED'].includes(order.status)
  )
    return order.status;
  return ['PENDING', 'FAILED'].includes(order.status)
    ? order.status
    : 'UNVERIFIED';
}

module.exports = { createOrderService, expireBatchSize, publicOrderStatus };
