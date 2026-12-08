const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { test } = require('node:test');
const { getJson } = require('../src/modules/metadata/client');
const {
  rawg,
  cheapshark,
  normalizeRawg,
} = require('../src/modules/metadata/sources');

function response(body, statusCode = 200, headers = {}) {
  return Object.assign(Readable.from([Buffer.from(body)]), {
    statusCode,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

test('bounding requests rejects invalid routes, redirects, media, malformed JSON and large bodies', async () => {
  for (const [path, res, code] of [
    ['https://example.invalid', null, 'INVALID_SOURCE_ROUTE'],
    [
      '/api/games',
      response('', 301, { location: 'https://example.invalid' }),
      'REDIRECT_REJECTED',
    ],
    [
      '/api/games',
      response('text', 200, { 'content-type': 'text/html' }),
      'INVALID_CONTENT_TYPE',
    ],
    ['/api/games', response('x'), 'INVALID_JSON'],
    ['/api/games', response('x'.repeat(1048577)), 'RESPONSE_TOO_LARGE'],
    ['/api/games', response('', 401), 'PROVIDER_DENIED'],
    ['/api/games', response('', 403), 'PROVIDER_DENIED'],
  ]) {
    await assert.rejects(
      getJson(
        'rawg',
        path,
        { key: 'test-canary' },
        { transport: async () => res },
      ),
      { code },
    );
  }
});

test('429 consumes request quota for each retry and respects Retry-After', async () => {
  let count = 0;
  const waits = [];
  const out = await getJson(
    'rawg',
    '/api/games',
    {},
    {
      beforeRequest: () => {
        count += 1;
      },
      transport: async () =>
        count === 1
          ? response('', 429, { 'retry-after': '1' })
          : response('{}'),
      wait: async (ms) => {
        waits.push(ms);
      },
    },
  );
  assert.deepEqual(out, {});
  assert.equal(count, 2);
  assert.ok(waits[0] >= 1000);
});

test('RAWG normalizes Unicode and taxonomy identities and keeps only permitted reference shapes', async () => {
  const row = normalizeRawg({
    id: 42,
    name: '  Cafe\u0301  ',
    genres: [
      { id: 1, name: ' Action ' },
      { id: 1, name: 'Action' },
    ],
    platforms: [
      { platform: { id: 4, name: 'PC' } },
      { platform: { id: 7, name: 'Console' } },
    ],
    developers: [{ id: 9, name: 'Developer' }],
    publishers: [{ id: 10, name: 'Publisher' }],
    background_image: 'https://media.rawg.io/cover.jpg',
    background_image_additional: 'https://media.rawg.io/cover.jpg?token=secret',
    released: '2026-02-30',
  });
  assert.equal(row.title, 'Café');
  assert.equal(row.genres.length, 1);
  assert.equal(row.platforms.length, 2);
  assert.equal(row.media.length, 1);
  assert.equal(row.released, null);
  assert.throws(() => rawg(''), { code: 'CONFIGURATION_REQUIRED' });
  const adapter = rawg('test_canary_credential', {
    transport: async () =>
      response(JSON.stringify({ id: 43, name: 'Wrong ID' })),
  });
  await assert.rejects(adapter.detail(42), { code: 'IDENTITY_CONFLICT' });
  const echoedKey = 'synthetic_key_reflection_canary';
  const reflected = rawg(echoedKey, {
    transport: async () =>
      response(JSON.stringify({ id: 42, name: echoedKey })),
  });
  await assert.rejects(reflected.detail(42), {
    code: 'PROVIDER_CONTENT_RESTRICTED',
  });
});

test('CheapShark exposes USD with its official user redirect and verifies schema', async () => {
  const deal = {
    dealID: 'abc%3D',
    gameID: '42',
    storeID: '1',
    title: 'Synthetic',
    salePrice: '1.99',
    normalPrice: '8.99',
  };
  const transport = async (url) =>
    response(
      JSON.stringify(
        url.pathname.endsWith('stores')
          ? [{ storeID: '1', storeName: 'Example store' }]
          : [deal],
      ),
    );
  const data = await cheapshark({ transport });
  assert.equal(data[0].currency, 'USD');
  assert.equal(data[0].storeName, 'Example store');
  assert.equal(new URL(data[0].url).searchParams.get('dealID'), deal.dealID);
  await assert.rejects(cheapshark({ transport: async () => response('{}') }), {
    code: 'INVALID_SCHEMA',
  });
});
