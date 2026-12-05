function createAccount(prisma) {
  return {
    order: (id, userId) =>
      prisma.order.findFirst({
        where: { id, userId },
        include: { items: true },
      }),
    orders: (userId) =>
      prisma.order.findMany({
        where: { userId },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      }),
  };
}

module.exports = { createAccount };
