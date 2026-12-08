const { createHash, randomUUID } = require('node:crypto');
const { transaction } = require('../../database/transaction');
const { failure } = require('./client');

const digest = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
const reference = (id) => 'https://api.rawg.io/api/games/' + id;

async function reserveRequest(prisma, runId, limits, now = new Date()) {
  await transaction(prisma, async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(42107, 31)`;
    const run = await tx.metadataRun.findUniqueOrThrow({
      where: { id: runId },
    });
    const cooldown = await tx.metadataQuota.findUnique({
      where: { source_period: { source: run.source, period: 'cooldown' } },
    });
    if (cooldown?.blockedUntil > now) throw failure('RATE_LIMITED');
    if (run.requests >= limits.run) throw failure('RUN_QUOTA_REACHED');
    const date = now.toISOString();
    for (const [period, max] of [
      [date.slice(0, 16), limits.minute],
      [date.slice(0, 10), limits.day],
      [date.slice(0, 7), limits.month],
    ]) {
      const where = { source_period: { source: run.source, period } };
      const usage = await tx.metadataQuota.findUnique({ where });
      if ((usage?.used ?? 0) >= max) throw failure('SOURCE_QUOTA_REACHED');
      await tx.metadataQuota.upsert({
        where,
        create: { ...where.source_period, used: 1 },
        update: { used: { increment: 1 } },
      });
    }
    await tx.metadataRun.update({
      where: { id: runId },
      data: { requests: { increment: 1 } },
    });
  });
}

async function pauseSource(prisma, delay) {
  await prisma.$executeRaw`
    INSERT INTO "MetadataQuota" (source, period, used, "blockedUntil")
    VALUES ('rawg', 'cooldown', 1, ${new Date(Date.now() + delay)})
    ON CONFLICT (source, period) DO UPDATE
    SET "blockedUntil" = greatest("MetadataQuota"."blockedUntil", EXCLUDED."blockedUntil")
  `;
}

async function binding(tx, externalId) {
  const key = { sourceCode: 'rawg', externalId };
  const [mapping, legacy] = await Promise.all([
    tx.externalIdentifier.findUnique({ where: { sourceCode_externalId: key } }),
    tx.game.findUnique({
      where: { rawgId: Number(externalId) },
      select: { id: true },
    }),
  ]);
  if (mapping && legacy && mapping.gameId !== legacy.id)
    return { conflict: true, candidates: [mapping.gameId, legacy.id] };
  return { gameId: mapping?.gameId ?? legacy?.id ?? null };
}

function candidate(runId, payload) {
  return {
    runId,
    externalId: payload.externalId,
    payload,
    reference: reference(payload.externalId),
    contentHash: digest(payload),
    state: 'STAGED',
  };
}

const taxonomies = [
  ['genres', 'genre', 'gameGenre', 'genreId'],
  ['developers', 'developer', 'gameDeveloper', 'developerId'],
  ['publishers', 'publisher', 'gamePublisher', 'publisherId'],
  ['platforms', 'platform', 'gamePlatform', 'platformId'],
];

async function applyCandidate(prisma, runId, externalId) {
  return transaction(prisma, async (tx) => {
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(42107, 32)`;
    const where = { runId_externalId: { runId, externalId } };
    const row = await tx.metadataCandidate.findUniqueOrThrow({ where });
    if (row.state !== 'STAGED') return row.state;
    const live = await binding(tx, externalId);
    if (live.conflict || (row.gameId && row.gameId !== live.gameId)) {
      await tx.metadataCandidate.update({
        where,
        data: { state: 'CONFLICT', reason: 'IDENTITY_CONFLICT' },
      });
      return 'CONFLICT';
    }
    const data = row.payload;
    const previous = await tx.metadataObservation.findUnique({
      where: { source_externalId: { source: 'rawg', externalId } },
    });
    if (previous && previous.observedAt > row.observedAt) {
      await tx.metadataCandidate.update({
        where,
        data: {
          state: 'UNCHANGED',
          reason: 'OLDER_OBSERVATION',
          gameId: live.gameId,
        },
      });
      return 'UNCHANGED';
    }
    let gameId = live.gameId;
    const state = !gameId
      ? 'CREATED'
      : previous?.contentHash === row.contentHash
        ? 'UNCHANGED'
        : 'UPDATED';
    if (!gameId) {
      gameId = randomUUID();
      await tx.$executeRaw`
        INSERT INTO "Game" (id, "rawgId", title, description, released, rating)
        VALUES (${gameId}, ${Number(externalId)}, ${data.title}, ${data.description}, ${data.released}, ${data.rating ?? 0})
      `;
    }
    await tx.$executeRaw`
      INSERT INTO "ExternalIdentifier" ("sourceCode", "externalId", "gameId", provenance)
      VALUES ('rawg', ${externalId}, ${gameId}, ${row.reference})
      ON CONFLICT ("sourceCode", "externalId") DO NOTHING
    `;
    if ((await binding(tx, externalId)).gameId !== gameId)
      throw failure('IDENTITY_CONFLICT');
    if (state !== 'UNCHANGED') {
      for (const [field, model, relation, fk] of taxonomies) {
        for (const entry of data[field]) {
          const stableId = 'rawg-' + entry.id;
          const genre =
            model === 'genre'
              ? await tx.genre.findUnique({ where: { rawgId: entry.id } })
              : null;
          const id = genre?.id ?? stableId;
          const create = { id, name: entry.name };
          if (model === 'genre')
            Object.assign(create, { slug: stableId, rawgId: entry.id });
          if (model === 'platform') create.code = id;
          await tx[model].upsert({ where: { id }, create, update: {} });
          const link = { gameId, [fk]: id };
          await tx[relation].upsert({
            where: { [`gameId_${fk}`]: link },
            create: link,
            update: {},
          });
        }
      }
      for (const [displayOrder, { kind, url }] of data.media.entries()) {
        await tx.$executeRaw`
          INSERT INTO "GameMedia" (id, "gameId", kind, url, "sourceCode", attribution, "displayOrder", "acquiredAt")
          VALUES (${randomUUID()}, ${gameId}, ${kind}, ${url}, 'rawg', 'RAWG', ${displayOrder}, ${row.observedAt})
          ON CONFLICT ("gameId", kind, url) DO NOTHING
        `;
      }
      const observation = {
        contentHash: row.contentHash,
        reference: row.reference,
        fields: data,
        observedAt: row.observedAt,
      };
      await tx.metadataObservation.upsert({
        where: { source_externalId: { source: 'rawg', externalId } },
        update: observation,
        create: { ...observation, source: 'rawg', externalId },
      });
    }
    if (state === 'UNCHANGED')
      await tx.metadataObservation.updateMany({
        where: {
          source: 'rawg',
          externalId,
          observedAt: { lt: row.observedAt },
        },
        data: { observedAt: row.observedAt },
      });
    await tx.metadataCandidate.update({ where, data: { state, gameId } });
    return state;
  });
}

module.exports = {
  reserveRequest,
  pauseSource,
  binding,
  candidate,
  applyCandidate,
};
