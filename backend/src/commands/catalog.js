require('../config');
const { parseArgs } = require('node:util');
const { PrismaClient } = require('@prisma/client');
const { failure } = require('../modules/metadata/client');
const { applyCandidate } = require('../modules/metadata/import');
const { acquire } = require('../modules/metadata/sync');

function integer(value, max) {
  if (!/^\d+$/.test(value ?? '') || Number(value) < 1 || Number(value) > max)
    throw failure('INVALID_ARGUMENT');
  return Number(value);
}

function configuration() {
  const url = URL.parse(process.env.CATALOG_DATABASE_URL ?? '');
  if (
    !url ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    !['/gamehub_test', '/gamehub_dev'].includes(url.pathname) ||
    !/^gamehub_importer(?:_[a-z0-9]+)?$/.test(url.username)
  )
    throw failure('IMPORT_TARGET_REQUIRED');
  return url.href;
}

async function main() {
  const {
    positionals: [command, ...extra],
    values,
  } = parseArgs({
    allowPositionals: true,
    options: {
      limit: { type: 'string', default: '10' },
      page: { type: 'string', default: '1' },
      'run-id': { type: 'string' },
      stage: { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      apply: { type: 'boolean' },
    },
  });
  if (extra.length || (values['dry-run'] && (values.stage || values.apply)))
    throw failure('INVALID_ARGUMENT');
  const limit = integer(values.limit, 20);
  const page = integer(values.page, 100);
  const runId = values['run-id'];
  if (runId && !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(runId))
    throw failure('INVALID_ARGUMENT');
  const output = (event, properties) =>
    process.stdout.write(JSON.stringify({ event, ...properties }) + '\n');
  if (command === 'sources') {
    output('catalog.sources', {
      rawg: 'APPROVAL_REQUIRED',
      cheapshark: 'INTERACTIVE_DEALS_ONLY',
    });
    return;
  }
  if (!['import', 'sync', 'resume', 'review', 'report'].includes(command))
    throw failure('INVALID_ARGUMENT');
  if (['resume', 'review'].includes(command) && !runId)
    throw failure('INVALID_ARGUMENT');
  if (values.apply && command !== 'review') throw failure('INVALID_ARGUMENT');
  if (values.stage && !['import', 'sync', 'resume'].includes(command))
    throw failure('INVALID_ARGUMENT');
  if (!values.stage && ['import', 'sync', 'resume'].includes(command)) {
    output('catalog.plan', {
      command,
      source: 'rawg',
      limit,
      page,
      runId,
      estimatedRequests: 3 * (limit + 1),
    });
    return;
  }
  const key = process.env.RAWG_API_KEY;
  if (values.stage && (!key || !/^[a-z\d_-]{8,128}$/i.test(key)))
    throw failure('CONFIGURATION_REQUIRED');
  if (values.stage || values.apply) {
    if (process.env.RAWG_USAGE_APPROVED !== 'true')
      throw failure('SOURCE_APPROVAL_REQUIRED');
  }
  const db = new PrismaClient({ datasourceUrl: configuration() });
  const controller = new globalThis.AbortController();
  const stop = () => controller.abort();
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  try {
    const [role] =
      await db.$queryRaw`SELECT rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls AS privileged,
      has_schema_privilege(current_user, 'public', 'CREATE') AS ddl,
      EXISTS (SELECT 1 FROM pg_auth_members WHERE member = pg_roles.oid) AS inherited
      FROM pg_roles WHERE rolname = current_user`;
    if (!role || role.privileged || role.ddl || role.inherited)
      throw failure('IMPORT_ROLE_REQUIRED');
    if (values.stage) {
      const limits = {
        run: integer(process.env.RAWG_RUN_BUDGET ?? '40', 100),
        minute: integer(process.env.RAWG_MINUTE_BUDGET ?? '10', 60),
        day: integer(process.env.RAWG_DAILY_BUDGET, 1000),
        month: integer(process.env.RAWG_MONTHLY_BUDGET, 20000),
      };
      let id = runId;
      if (command !== 'resume') {
        const existing =
          command === 'sync'
            ? await db.$queryRaw`
          SELECT i."externalId" FROM "ExternalIdentifier" i LEFT JOIN "MetadataObservation" o
            ON o.source = i."sourceCode" AND o."externalId" = i."externalId"
          WHERE i."sourceCode" = 'rawg' AND i."externalId" ~ '^[1-9][0-9]{0,9}$'
          ORDER BY o."observedAt" NULLS FIRST, i."externalId"
          OFFSET ${(page - 1) * limit} LIMIT ${limit}
        `
            : null;
        const ids = existing
          ?.map(({ externalId }) => Number(externalId))
          .filter(
            (value) =>
              Number.isInteger(value) && value > 0 && value <= 2147483647,
          );
        id = (
          await db.metadataRun.create({
            data: {
              source: 'rawg',
              mode: command,
              scope: { page, limit, ...(ids ? { ids } : {}) },
            },
          })
        ).id;
      }
      output('catalog.started', { runId: id, source: 'rawg' });
      await acquire(db, id, key, limits, controller.signal);
      output('catalog.staged', { runId: id });
    } else if (runId) {
      const run = await db.metadataRun.findUniqueOrThrow({
        where: { id: runId },
      });
      const records = await db.metadataCandidate.findMany({
        where: { runId },
        orderBy: { externalId: 'asc' },
        take: 20,
      });
      if (
        values.apply &&
        !['STAGED', 'APPLIED', 'REVIEW_REQUIRED'].includes(run.state)
      )
        throw failure('RUN_NOT_STAGED');
      for (const record of records) {
        if (controller.signal.aborted) throw failure('INTERRUPTED');
        const state = values.apply
          ? await applyCandidate(db, runId, record.externalId)
          : record.state;
        const { payload } = record;
        output('catalog.record', {
          runId,
          externalId: record.externalId,
          gameId: record.gameId,
          state,
          reason: record.reason,
          proposal:
            record.state === 'STAGED'
              ? record.gameId
                ? 'UPDATE_OBSERVATION'
                : 'CREATE_GAME'
              : undefined,
          mediaPolicy: payload?.media?.length ? 'REFERENCE_ONLY' : undefined,
          candidates: payload?.candidates,
          mediaReferences: payload?.media?.length,
          taxonomy:
            payload &&
            ['genres', 'developers', 'publishers', 'platforms'].map((field) => [
              field,
              payload[field]?.length,
            ]),
        });
      }
      const state = values.apply
        ? (
            await db.metadataRun.update({
              where: { id: runId },
              data: {
                state:
                  records.some((record) =>
                    ['CONFLICT', 'REVIEW_REQUIRED'].includes(record.state),
                  ) ||
                  (await db.metadataCandidate.count({
                    where: { runId, state: 'CONFLICT' },
                  }))
                    ? 'REVIEW_REQUIRED'
                    : 'APPLIED',
              },
            })
          ).state
        : run.state;
      output('catalog.run', {
        runId,
        source: run.source,
        requests: run.requests,
        cursor: run.cursor,
        state,
      });
    } else {
      output('catalog.report', {
        games: await db.game.count(),
        identifiers: await db.externalIdentifier.count(),
        media: await db.gameMedia.count(),
        runs: await db.metadataRun.findMany({
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            state: true,
            requests: true,
            cursor: true,
            failure: true,
          },
        }),
      });
    }
  } finally {
    process.removeListener('SIGTERM', stop);
    process.removeListener('SIGINT', stop);
    await db.$disconnect();
  }
}

main().catch((error) => {
  process.stderr.write(
    JSON.stringify({
      event: 'catalog.failed',
      code: /^[A-Z_]+$/.test(error.code ?? '') ? error.code : 'IMPORT_FAILED',
    }) + '\n',
  );
  process.exitCode = 1;
});
