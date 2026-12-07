const { createHash } = require('node:crypto');
const { AppError } = require('../shared/errors');
const { transaction } = require('../database/transaction');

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
  transaction,
};
