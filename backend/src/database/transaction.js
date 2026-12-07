const { AppError } = require('../shared/errors');

async function transaction(prisma, work) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT set_config('statement_timeout', '8000', true), set_config('lock_timeout', '3500', true)`;
        return work(tx);
      },
      { maxWait: 3000, timeout: 10000 },
    );
  } catch (error) {
    if (
      ['P2034', 'P2028'].includes(error.code) ||
      (error.code === 'P2010' &&
        ['40P01', '40001', '55P03', '57014'].includes(error.meta?.code))
    )
      throw new AppError(
        'CONFLICT',
        'Concurrent change. Try the same request again.',
      );
    throw error;
  }
}

module.exports = { transaction };
