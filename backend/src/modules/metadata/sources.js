const { URLSearchParams } = require('node:url');
const { failure, getJson } = require('./client');

function clean(value, limit) {
  return typeof value === 'string'
    ? value.normalize('NFC').trim().slice(0, limit) || null
    : null;
}

function id(value) {
  if (!Number.isInteger(value) || value < 1 || value > 2147483647)
    throw failure('INVALID_SOURCE_ID');
  return value;
}

function taxonomy(list, wrapper) {
  if (!Array.isArray(list)) return [];
  const unique = new Map();
  for (const entry of list.slice(0, 40)) {
    const row = wrapper ? entry?.[wrapper] : entry;
    const name = clean(row?.name, 150);
    if (name && Number.isInteger(row.id) && row.id > 0 && row.id <= 2147483647)
      unique.set(row.id, { id: row.id, name });
  }
  return [...unique.values()].sort((a, b) => a.id - b.id);
}

function mediaReference(value, kind) {
  if (typeof value !== 'string' || value.length > 500) return [];
  const url = URL.parse(value);
  return url?.origin === 'https://media.rawg.io' &&
    !url.username &&
    !url.password &&
    !url.search &&
    !url.hash
    ? [{ kind, url: url.href }]
    : [];
}

function normalizeRawg(row) {
  const externalId = id(row?.id);
  const title = clean(row.name, 240);
  if (!title) throw failure('INVALID_SOURCE_TITLE');
  const date = row.released;
  return {
    externalId: String(externalId),
    title,
    description: clean(row.description_raw, 6000),
    released:
      typeof date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date)
        ? date
        : null,
    rating:
      Number.isFinite(row.rating) && row.rating >= 0 && row.rating <= 5
        ? row.rating
        : null,
    genres: taxonomy(row.genres),
    developers: taxonomy(row.developers),
    publishers: taxonomy(row.publishers),
    platforms: taxonomy(row.platforms, 'platform'),
    stores: taxonomy(row.stores, 'store'),
    media: [
      ...mediaReference(row.background_image, 'COVER'),
      ...mediaReference(row.background_image_additional, 'BACKGROUND'),
      ...(Array.isArray(row.short_screenshots)
        ? row.short_screenshots
            .slice(0, 10)
            .flatMap((item) => mediaReference(item?.image, 'SCREENSHOT'))
        : []),
    ],
  };
}

function rawg(key, options) {
  if (typeof key !== 'string' || !/^[a-z\d_-]{8,128}$/i.test(key))
    throw failure('CONFIGURATION_REQUIRED');
  return {
    async list(page, pageSize) {
      const result = await getJson(
        'rawg',
        '/api/games',
        { key, page, page_size: pageSize },
        options,
      );
      if (!Array.isArray(result?.results) || result.results.length > pageSize)
        throw failure('INVALID_SCHEMA');
      return {
        ids: [...new Set(result.results.map((row) => id(row?.id)))],
        more: Boolean(result.next),
      };
    },
    async detail(externalId) {
      const path = '/api/games/' + id(externalId);
      const row = normalizeRawg(await getJson('rawg', path, { key }, options));
      if (JSON.stringify(row).includes(key))
        throw failure('PROVIDER_CONTENT_RESTRICTED');
      if (row.externalId !== String(externalId))
        throw failure('IDENTITY_CONFLICT');
      return row;
    },
  };
}

function decimal(value) {
  if (typeof value !== 'string' || !/^\d{1,8}(?:\.\d{1,2})?$/.test(value))
    throw failure('INVALID_SCHEMA');
  return value;
}

async function cheapshark(options) {
  const [deals, stores] = await Promise.all([
    getJson('cheapshark', '/api/1.0/deals', { pageSize: 12 }, options),
    getJson('cheapshark', '/api/1.0/stores', {}, options),
  ]);
  if (
    !Array.isArray(deals) ||
    deals.length > 12 ||
    !Array.isArray(stores) ||
    stores.length > 100
  )
    throw failure('INVALID_SCHEMA');
  const names = new Map(
    stores.map((store) => [store.storeID, clean(store.storeName, 100)]),
  );
  const retrievedAt = new Date().toISOString();
  return deals.map((deal) => {
    const title = clean(deal?.title, 240);
    if (
      !title ||
      typeof deal.dealID !== 'string' ||
      !/^[\w%+/=-]{1,300}$/.test(deal.dealID) ||
      !/^\d{1,12}$/.test(deal.gameID) ||
      !/^\d{1,12}$/.test(deal.storeID)
    )
      throw failure('INVALID_SCHEMA');
    return {
      dealId: deal.dealID,
      title,
      externalGameId: deal.gameID,
      steamAppId: /^\d{1,12}$/.test(deal.steamAppID) ? deal.steamAppID : null,
      storeId: deal.storeID,
      storeName: names.get(deal.storeID) ?? null,
      salePrice: decimal(deal.salePrice),
      normalPrice: decimal(deal.normalPrice),
      savings:
        typeof deal.savings === 'string' &&
        /^-?\d{1,4}(?:\.\d{1,8})?$/.test(deal.savings)
          ? deal.savings
          : null,
      currency: 'USD',
      retrievedAt,
      url:
        'https://www.cheapshark.com/redirect?' +
        new URLSearchParams({ dealID: deal.dealID }),
    };
  });
}

module.exports = { rawg, cheapshark, normalizeRawg };
