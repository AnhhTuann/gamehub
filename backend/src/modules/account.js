const { AppError } = require('../shared/errors');
const { page, pageSize } = require('./pagination');

const orderItemInclude = { game: { include: { genre: true } } };
const linePageSize = 50;
const itemOrder = [{ gameId: 'asc' }, { id: 'asc' }];
const include = {
  items: { orderBy: itemOrder, take: linePageSize, include: orderItemInclude },
  _count: { select: { items: true } },
};

function createAccount(prisma) {
  return {
    order: (id, userId) =>
      prisma.order.findFirst({ where: { id, userId }, include }),
    orders: (userId, args) => page(prisma.order, args, { userId }, include),
    lines: (order, { first = linePageSize, offset = 0 }) => {
      const take = pageSize(first);
      if (!Number.isInteger(offset) || offset < 0 || offset > 5000)
        throw new AppError('BAD_USER_INPUT', 'Invalid line offset');
      if (offset === 0 && order.items) return order.items.slice(0, take);
      return prisma.orderItem.findMany({
        where: { orderId: order.id },
        orderBy: itemOrder,
        skip: offset,
        take,
        include: orderItemInclude,
      });
    },
  };
}

module.exports = { createAccount };
