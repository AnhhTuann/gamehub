const assert = require('node:assert/strict');
const test = require('node:test');
const {
  add,
  compare,
  moneyView,
  multiply,
  normalize,
  serialize,
  subtract,
} = require('../src/services/money');

test('commercial money accepts exact decimal strings and explicit per-currency precision', () => {
  for (const [code, value, expected] of [
    ['VND', '12500', '12500'],
    ['JPY', '1', '1'],
    ['USD', '1.2', '1.20'],
    ['EUR', '0', '0.00'],
    ['KWD', '1.002', '1.002'],
  ]) {
    assert.deepEqual(serialize(normalize(value, code)), {
      amount: expected,
      currency: code,
      verification: 'VERIFIED_CURRENCY',
    });
  }
  assert.throws(() => normalize('1.1', 'VND'), { code: 'BAD_USER_INPUT' });
  assert.throws(() => normalize('1.1', 'JPY'), { code: 'BAD_USER_INPUT' });
  assert.throws(() => normalize('1.002', 'USD'), { code: 'BAD_USER_INPUT' });
  assert.throws(() => normalize('1', 'XXX'), { code: 'CURRENCY_UNAVAILABLE' });
});

test('half-up rounding is explicit and monetary inputs reject negatives, malformed data and overflow', () => {
  assert.equal(
    serialize(normalize('1.005', 'USD', { round: true })).amount,
    '1.01',
  );
  assert.equal(
    serialize(normalize('0.0005', 'KWD', { round: true })).amount,
    '0.001',
  );
  assert.equal(serialize(normalize('50000000', 'USD')).amount, '50000000.00');
  for (const invalid of [
    '-0.01',
    '50000000.01',
    'NaN',
    'Infinity',
    '1e2',
    '',
    0.1,
  ])
    assert.throws(() => normalize(invalid, 'USD'), { code: 'BAD_USER_INPUT' });
});

test('pricing arithmetic, comparisons and serialization preserve exact values and reject mixed currencies', () => {
  const left = normalize('0.1', 'USD');
  const right = normalize('0.2', 'USD');
  const sum = add(left, right);
  assert.equal(
    JSON.stringify(serialize(sum)),
    '{"amount":"0.30","currency":"USD","verification":"VERIFIED_CURRENCY"}',
  );
  assert.equal(compare(subtract(sum, right), left), 0);
  assert.equal(serialize(multiply(left, 3)).amount, '0.30');
  assert.throws(() => add(left, normalize('0.10', 'EUR')), {
    code: 'CURRENCY_MISMATCH',
  });
  assert.throws(() => multiply(left, 51), { code: 'BAD_USER_INPUT' });
  assert.throws(() => multiply(normalize('50000000', 'USD'), 2), {
    code: 'BAD_USER_INPUT',
  });
});

test('legacy representation retains fractional evidence without interpreting currency', () => {
  assert.deepEqual(moneyView(null, 1.005, null), {
    amount: '1.005',
    currency: null,
    verification: 'UNKNOWN_CURRENCY',
  });
  assert.deepEqual(moneyView(null, Infinity, null), {
    amount: null,
    currency: null,
    verification: 'INVALID_AMOUNT',
  });
  assert.equal(moneyView(null, -1.125, null).amount, '-1.125');
});
