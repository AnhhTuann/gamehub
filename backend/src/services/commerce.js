const { createHash } = require('node:crypto');
const { Prisma } = require('@prisma/client');
const { AppError } = require('../shared/errors');

const maxLineQuantity = 10;
const maxCartQuantity = 50;

function fingerprint(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function assertQuantity(quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > maxLineQuantity)
    throw new AppError(
      'BAD_USER_INPUT',
      'Quantity must be an integer from 1 to 10',
    );
}

function priceMinor(price) {
  if (!Number.isFinite(price) || price < 0 || price > 1000000)
    throw new AppError('CONFLICT', 'Catalog price is unavailable');
  return new Prisma.Decimal(price.toString())
    .times(100)
    .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber();
}

async function transaction(prisma, work) {
  try {
    return await prisma.$transaction(work, { timeout: 10000 });
  } catch (error) {
    if (
      ['P2034', 'P2028'].includes(error.code) ||
      (error.code === 'P2010' && ['40P01', '40001'].includes(error.meta?.code))
    )
      throw new AppError(
        'CONFLICT',
        'Concurrent change. Try the same request again.',
      );
    throw error;
  }
}

async function lockOwner(tx, session) {
  // Match V0.2.0B's user-before-session lock order. Cart writes for one owner serialize here.
  const [user] =
    await tx.$queryRaw`SELECT "isActive", role FROM "User" WHERE id = ${session.userId} FOR UPDATE`;
  const [current] =
    await tx.$queryRaw`SELECT "revokedAt", "expiresAt" FROM "AuthSession" WHERE digest = ${session.digest} FOR SHARE`;
  if (
    !user?.isActive ||
    user.role !== session.role ||
    !current ||
    current.revokedAt ||
    current.expiresAt <= new Date()
  ) {
    throw new AppError('UNAUTHENTICATED', 'Session is no longer valid');
  }
}

module.exports = {
  assertQuantity,
  fingerprint,
  lockOwner,
  maxCartQuantity,
  priceMinor,
  transaction,
};
