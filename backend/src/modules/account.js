const { AppError } = require('../shared/errors');

function createAccount(prisma) {
  return {
    async requireActive(user) {
      if (!user) throw new AppError('UNAUTHENTICATED', 'Not authenticated');
      const account = await prisma.user.findUnique({
        where: { id: user.userId },
      });
      if (!account?.isActive)
        throw new AppError('UNAUTHENTICATED', 'Not authenticated');
      return account;
    },
    orders: (userId) =>
      prisma.order.findMany({
        where: { userId },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      }),
  };
}

module.exports = { createAccount };
