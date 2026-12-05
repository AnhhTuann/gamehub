const { AppError } = require('./errors');

function invalid(field) {
  throw new AppError('BAD_USER_INPUT', `Invalid ${field}`);
}

function uuid(value, field = 'id') {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value))
    invalid(field);
  return value;
}

function email(value) {
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    invalid('email');
}

function password(value, minimum) {
  if (value.length < minimum || Buffer.byteLength(value) > 72)
    invalid('password');
}

function text(value, field, maximum, required = false) {
  if (value == null && !required) return;
  if (
    typeof value !== 'string' ||
    value.length > maximum ||
    (required && !value.trim())
  )
    invalid(field);
}

function rawgId(value) {
  // Negative IDs belong to the dedicated catalog fixtures.
  if (!Number.isInteger(value) || value === 0) invalid('rawgId');
  return value;
}

module.exports = { email, password, rawgId, text, uuid };
