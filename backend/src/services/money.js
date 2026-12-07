const { Prisma } = require('@prisma/client');
const { AppError } = require('../shared/errors');

const exponents = Object.freeze({ VND: 0, JPY: 0, USD: 2, EUR: 2, KWD: 3 });
const maximum = 50_000_000;
const maxUnitPrice = 1_000_000;

function decimal(value) {
  if (value instanceof Prisma.Decimal && value.isFinite()) return value;
  if (
    typeof value === 'string' &&
    value.length <= 660 &&
    /^-?\d+(?:\.\d+)?$/.test(value)
  )
    return new Prisma.Decimal(value);
  throw new AppError('BAD_USER_INPUT', 'Invalid decimal amount');
}

function checked(amount, currency, limit) {
  if (!Object.hasOwn(exponents, currency))
    throw new AppError('CURRENCY_UNAVAILABLE', 'Currency is unavailable');
  if (amount.isNegative() || amount.gt(limit))
    throw new AppError(
      'BAD_USER_INPUT',
      'Amount is outside the supported range',
    );
  return exponents[currency];
}

function normalize(value, currency, { round = false, limit = maximum } = {}) {
  const amount = decimal(value);
  const exponent = checked(amount, currency, limit);
  const normalized = amount.toDecimalPlaces(
    exponent,
    Prisma.Decimal.ROUND_HALF_UP,
  );
  if (!round && !normalized.eq(amount))
    throw new AppError('BAD_USER_INPUT', 'Amount exceeds currency precision');
  return { amount: normalized, currency };
}

function compatible(left, right) {
  if (left.currency !== right.currency)
    throw new AppError(
      'CURRENCY_MISMATCH',
      'Products use different currencies',
    );
}

function add(left, right) {
  compatible(left, right);
  return normalize(left.amount.plus(right.amount), left.currency);
}

function subtract(left, right) {
  compatible(left, right);
  return normalize(left.amount.minus(right.amount), left.currency);
}

function multiply(money, quantity) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50)
    throw new AppError('BAD_USER_INPUT', 'Invalid quantity');
  return normalize(money.amount.times(quantity), money.currency);
}

function compare(left, right) {
  compatible(left, right);
  return left.amount.comparedTo(right.amount);
}

function serialize(money) {
  return {
    amount: money.amount.toFixed(exponents[money.currency]),
    currency: money.currency,
    verification: 'VERIFIED_CURRENCY',
  };
}

function moneyView(exact, legacy, currency, limit = maximum) {
  if (currency && exact)
    return serialize(normalize(exact, currency, { limit }));
  const amount =
    exact ??
    (Number.isFinite(legacy) ? new Prisma.Decimal(legacy.toString()) : null);
  return {
    amount: amount?.toFixed() ?? null,
    currency: null,
    verification:
      !amount || amount.isNegative() || amount.gt(limit)
        ? 'INVALID_AMOUNT'
        : 'UNKNOWN_CURRENCY',
  };
}

function catalogMoney(game) {
  return moneyView(
    game.priceAmount,
    game.price,
    game.currencyCode,
    maxUnitPrice,
  );
}

module.exports = {
  add,
  catalogMoney,
  compare,
  moneyView,
  multiply,
  normalize,
  serialize,
  subtract,
};
