const assert = require('node:assert/strict');
const test = require('node:test');
const { buildSchema, parse, validate } = require('graphql');
const { readConfig } = require('../src/config');
const schema = buildSchema(require('../src/graphql/schema'));

const valid = {
  JWT_SECRET: 'x'.repeat(32),
  DATABASE_URL: 'postgresql://127.0.0.1/gamehub_test',
};

test('configuration rejects missing, short and placeholder JWT secrets', () => {
  for (const secret of [
    undefined,
    'short',
    'replace-with-generated-random-value',
  ]) {
    assert.throws(
      () => readConfig({ ...valid, JWT_SECRET: secret }),
      /JWT_SECRET/,
    );
  }
});

test('configuration rejects invalid database URL, ports and origins', () => {
  assert.throws(
    () => readConfig({ ...valid, DATABASE_URL: 'file:dev.db' }),
    /DATABASE_URL/,
  );
  assert.throws(() => readConfig({ ...valid, PORT: '70000' }), /PORT/);
  assert.throws(
    () => readConfig({ ...valid, DEV_ORIGINS: '*' }),
    /DEV_ORIGINS/,
  );
  assert.equal(readConfig(valid).port, 4000);
});

test('GraphQL contract accepts catalog, current identity and login operations', () => {
  for (const operation of [
    '{ games { rawgId title } }',
    '{ me { id role } }',
    'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { token } }',
  ]) {
    assert.deepEqual(validate(schema, parse(operation)), []);
  }
});

test('GraphQL User contract omits password hashes', () => {
  assert.equal(schema.getType('User').getFields().password, undefined);
});
