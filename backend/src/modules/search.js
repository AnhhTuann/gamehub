const { createHash } = require('node:crypto');
const { Prisma } = require('@prisma/client');
const { sql, join, empty } = Prisma;
const { AppError } = require('../shared/errors');
const { text } = require('../shared/validation');
const { normalize, maxUnitPrice } = require('../services/money');
const { pageSize } = require('./pagination');

function invalid() {
  throw new AppError(
    'BAD_USER_INPUT',
    'Invalid catalog parameters or stale cursor',
  );
}

function phrase(value = '') {
  text(value, 'search', 120);
  if (value?.includes('\0') || (value && !value.isWellFormed())) invalid();
  return (value ?? '').normalize('NFC').trim().replace(/\s+/gu, ' ');
}

// Identifiers come only from this closed registry.
const taxonomy = {
  genreIds: 'Genre',
  developerIds: 'Developer',
  publisherIds: 'Publisher',
  platformIds: 'Platform',
};
const commercial = {
  storeIds: 'storeId',
  editionIds: 'editionId',
  targetPlatformIds: 'platformId',
};
// Fast path for printable ASCII with no repeated spaces. All other labels
// retain Unicode composition and whitespace normalization.
const title = sql`lower(btrim(CASE WHEN g.title COLLATE "C" ~ '^[ -~]+$' AND strpos(g.title,'  ')=0
  THEN g.title ELSE regexp_replace(normalize(g.title), '[[:space:]]+', ' ', 'g') END))`;
// Legacy release dates are text. Never cast arbitrary input to a date.
const release = sql`CASE WHEN g.released ~ '^[0-9]{4}-(0[1-9]|1[012])-(0[1-9]|[12][0-9]|3[01])$'
    AND left(g.released,4)<>'0000' THEN
    CASE WHEN right(g.released,2)::int <= extract(day from
      make_date(left(g.released,4)::int,substr(g.released,6,2)::int,1) + interval '1 month - 1 day')
    THEN g.released END END`;

function plan({ search, filter, sort }, facets = false) {
  const q = phrase(search);
  const f = filter ?? {};
  const mode = sort ?? 'RELEVANCE';
  const where = [sql`true`],
    sku = [];
  const canonical = {};
  for (const key of Object.keys({ ...taxonomy, ...commercial })) {
    const ids = f[key] ?? [];
    if (
      ids.length > 10 ||
      ids.some((id) => !/^[-a-zA-Z0-9_:]{1,128}$/.test(id))
    )
      invalid();
    if (!ids.length) continue;
    canonical[key] = [...new Set(ids)].sort();
    if (taxonomy[key]) {
      const relation = Prisma.raw('"Game' + taxonomy[key] + '"');
      const column = Prisma.raw('"' + key.slice(0, -1) + '"');
      where.push(
        sql`g.id IN (SELECT "gameId" FROM ${relation} WHERE ${column} IN (${join(ids)}))`,
      );
    } else
      sku.push(
        sql`s.${Prisma.raw('"' + commercial[key] + '"')} IN (${join(ids)})`,
      );
  }
  for (const [field, expr, min, max] of [
    ['Rating', sql`g.rating`, 0, 5],
    ['Year', sql`left((${release}),4)::int`, 1, 9999],
  ]) {
    const a = f['min' + field] ?? min,
      b = f['max' + field] ?? max;
    if (a < min || b > max || a > b) invalid();
    if (f['min' + field] != null || f['max' + field] != null) {
      canonical[field] = [a, b];
      where.push(sql`${expr} BETWEEN ${a} AND ${b}`);
    }
  }
  if (f.currency != null) {
    const amount = (v) =>
      normalize(v, f.currency, { limit: maxUnitPrice }).amount;
    const lo = amount(f.minPrice ?? '0'),
      hi = amount(f.maxPrice ?? String(maxUnitPrice));
    if (lo.gt(hi)) invalid();
    canonical.price = [f.currency, lo.toFixed(), hi.toFixed()];
    sku.push(
      sql`p."currencyCode"=${f.currency} AND p.amount BETWEEN ${lo} AND ${hi}`,
    );
  } else if (
    f.minPrice != null ||
    f.maxPrice != null ||
    mode.startsWith('PRICE')
  )
    invalid();
  if (f.availableOnly) sku.push(sql`i.available>0`);
  const required = !!(sku.length || f.sellableOnly);
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify([q, mode, canonical, !!f.sellableOnly, !!f.availableOnly]),
    )
    .digest('hex');
  const needle = sql`lower(${q})`;
  // A single alphanumeric token has no query operators. A bound word
  // boundary check avoids building a vector for every autocomplete hit.
  const tokenMatch = /^[a-zA-Z0-9]+$/.test(q)
    ? sql`label ~ ${'\\m' + q.toLowerCase() + '\\M'}`
    : sql`to_tsvector('simple',label) @@ plainto_tsquery('simple',${needle})`;
  // Keep the narrow text projection separate so the planner cannot inline
  // normalization and tokenization into every filtering and sorting branch.
  const source = q
    ? sql`(
    WITH names AS MATERIALIZED (
      SELECT g.id,g."createdAt",g.rating,g.released,${title} AS label
      FROM "Game" g WHERE ${join(where, ' AND ')}
    ), scored AS MATERIALIZED (
      SELECT *, CASE WHEN label=${needle} THEN 4 WHEN starts_with(label,${needle}) THEN 3
        WHEN ${tokenMatch} THEN 2
        WHEN strpos(label,${needle})>0 THEN 1 ELSE 0 END AS relevance
      FROM names
    ) SELECT * FROM scored WHERE relevance>0
  ) g`
    : sql`"Game" g`;
  const predicates = q ? empty : sql`WHERE ${join(where, ' AND ')}`;
  const keys = {
    RELEVANCE: q ? sql`g.relevance` : sql`g."createdAt"`,
    NEWEST: sql`g."createdAt"`,
    TITLE_ASC: q ? sql`g.label` : title,
    TITLE_DESC: q ? sql`g.label` : title,
    RATING_DESC: sql`g.rating`,
    RELEASE_DATE_ASC: release,
    RELEASE_DATE_DESC: release,
    PRICE_ASC: sql`o.amount`,
    PRICE_DESC: sql`o.amount`,
  };
  if (!Object.hasOwn(keys, mode)) invalid();
  const offers = sql`SELECT s."gameId",s.id AS "skuId",s."storeId",s."platformId",s."editionId",p.amount,p."currencyCode",i.available>0 AS stocked
    FROM "ProductSKU" s JOIN "GameEdition" e ON e.id=s."editionId" AND e.verified
    JOIN "ProductPrice" p ON p."skuId"=s.id JOIN "Inventory" i ON i."skuId"=s.id
    WHERE s.status='ACTIVE' AND s.verified AND s."regionCode"='GLOBAL' AND s.activation ~ '[^[:space:]]'
    AND s."storeId" IS NOT NULL AND s."platformId" IS NOT NULL AND p."currencyCode" IS NOT NULL AND p.amount IS NOT NULL
    ${sku.length ? sql`AND ${join(sku, ' AND ')}` : empty}`;
  const games = sql`SELECT g.id FROM ${source} ${predicates}`;
  if (facets) return { offers, games, required };
  const offerJoin = required
    ? sql`JOIN (SELECT DISTINCT ON ("gameId") * FROM (${offers}) eligible
    ORDER BY "gameId",${f.currency ? sql`amount,` : empty}stocked DESC,"skuId") o ON o."gameId"=g.id`
    : empty;
  const ranked = sql`SELECT g.id,${keys[mode]} AS k,${required ? sql`o."skuId"` : sql`NULL::text`} AS "matchedSkuId"
    FROM ${source} ${offerJoin} ${predicates}`;
  return { ranked, mode, fingerprint };
}

function decode(after, mode, fingerprint) {
  if (after == null) return null;
  if (!/^[\w-]{1,512}$/.test(after)) invalid();
  let data;
  try {
    data = JSON.parse(Buffer.from(after, 'base64url').toString());
  } catch {
    invalid();
  }
  if (
    !Array.isArray(data) ||
    data.length !== 5 ||
    data[0] !== 1 ||
    data[1] !== mode ||
    data[2] !== fingerprint ||
    typeof data[3] !== 'string' ||
    Buffer.from(JSON.stringify(data)).toString('base64url') !== after ||
    !/^[a-f0-9]{32}$/.test(data[3]) ||
    typeof data[4] !== 'string' ||
    !/^[-a-zA-Z0-9_:]{1,128}$/.test(data[4])
  )
    invalid();
  return { hash: data[3], id: data[4] };
}

async function searchPage(prisma, args) {
  const size = pageSize(args.first);
  const { ranked, mode, fingerprint } = plan(args);
  const cursor = decode(args.after, mode, fingerprint);
  const asc = mode.endsWith('_ASC');
  // Include the anchor to detect a changed/deleted sort key without trusting a client cast.
  const seek = cursor
    ? sql`CROSS JOIN (SELECT * FROM ranked WHERE id=${cursor.id} AND md5(jsonb_build_array(k)::text)=${cursor.hash}) a
    WHERE r.k ${asc ? sql`>` : sql`<`} a.k OR (r.k IS NULL AND a.k IS NOT NULL)
      OR (r.k IS NOT DISTINCT FROM a.k AND r.id>=a.id)`
    : empty;
  const order = sql`r.k ${asc ? sql`ASC` : sql`DESC`} NULLS LAST,r.id`;
  const rows = await prisma.$queryRaw(sql`WITH ranked AS (${ranked}), slice AS (
    SELECT r.* FROM ranked r ${seek} ORDER BY ${order} LIMIT ${size + (cursor ? 2 : 1)})
    SELECT g.id,g.title,g.rating,g.description,g.price,g.released,g."createdAt",g."rawgId",r."matchedSkuId",
      md5(jsonb_build_array(r.k)::text) AS hash,to_jsonb(t) AS genre,
      picture.url AS cover,picture.attribution AS "coverAttribution"
    FROM slice r JOIN "Game" g ON g.id=r.id LEFT JOIN "Genre" t ON t.id=g."genreId"
    LEFT JOIN LATERAL (SELECT url,attribution FROM "GameMedia" WHERE "gameId"=g.id AND verified AND "displayAllowed"
        AND kind='COVER' AND url LIKE 'https://%' ORDER BY "displayOrder",id LIMIT 1) picture ON true ORDER BY ${order}`);
  if (cursor && rows.shift()?.id !== cursor.id) invalid();
  const items = rows.slice(0, size),
    last = items.at(-1);
  return {
    items,
    nextCursor:
      rows.length > size
        ? Buffer.from(
            JSON.stringify([1, mode, fingerprint, last.hash, last.id]),
          ).toString('base64url')
        : null,
  };
}

async function facets(prisma, args) {
  const { offers, games, required } = plan(args, true);
  const name = phrase(args.optionSearch);
  const groups = [];
  const named = name
    ? sql`WHERE strpos(lower(normalize(name)),lower(${name}))>0`
    : empty;
  // Group before joining labels. The link PK is (gameId, taxonomyId).
  for (const [key, model] of Object.entries(taxonomy)) {
    const relation = Prisma.raw('"Game' + model + '"'),
      column = Prisma.raw('"' + key.slice(0, -1) + '"');
    groups.push(sql`SELECT ${key}::text AS kind,t.id,t.name,c.count FROM (
      SELECT j.${column} AS id, count(*)::int AS count
      FROM matched m JOIN ${relation} j ON j."gameId"=m.id GROUP BY j.${column}
    ) c JOIN ${Prisma.raw('"' + model + '"')} t ON t.id=c.id`);
  }
  for (const [key, model] of Object.entries({
    storeIds: 'DistributionStore',
    editionIds: 'GameEdition',
    targetPlatformIds: 'Platform',
  })) {
    const column = Prisma.raw('"' + commercial[key] + '"');
    // Each edition belongs to exactly one game, even with several stores.
    const counts =
      key === 'editionIds'
        ? sql`SELECT DISTINCT "editionId" AS id, 1 AS count FROM eligible`
        : sql`SELECT id,count(*)::int AS count FROM
          (SELECT DISTINCT ${column} AS id,"gameId" FROM eligible) pairs GROUP BY id`;
    groups.push(sql`SELECT ${key}::text,t.id,coalesce(t.name,t.code),c.count FROM (${counts}) c
      JOIN ${Prisma.raw('"' + model + '"')} t ON t.id=c.id`);
  }
  groups.push(
    sql`SELECT 'currency',"currencyCode","currencyCode",count(*)::int FROM
      (SELECT DISTINCT "currencyCode","gameId" FROM eligible) pairs GROUP BY "currencyCode"`,
    sql`SELECT 'availableOnly','true','In stock',count(*)::int FROM (SELECT DISTINCT "gameId" FROM eligible WHERE stocked) stocked`,
    sql`SELECT 'sellableOnly','true','Verified listing',count(*)::int FROM (SELECT DISTINCT "gameId" FROM eligible) listed`,
  );
  return prisma.$queryRaw(sql`WITH games AS (${games}),
    eligible AS (SELECT o."gameId",o."storeId",o."platformId",o."editionId",o."currencyCode",o.stocked
      FROM (${offers}) o JOIN games g ON g.id=o."gameId"),
    matched AS (SELECT id FROM games ${required ? sql`WHERE id IN (SELECT "gameId" FROM eligible)` : empty}),
    counts AS (${join(groups, ' UNION ALL ')})
    SELECT * FROM (SELECT *,row_number() OVER(PARTITION BY kind ORDER BY count DESC,name,id)::int AS pos
      FROM counts ${named}) ranked WHERE pos<=20 AND count>0 ORDER BY kind,pos`);
}

module.exports = { searchPage, facets, phrase };
