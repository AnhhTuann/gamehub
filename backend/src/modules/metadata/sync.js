const { randomUUID } = require('node:crypto');
const { transaction } = require('../../database/transaction');
const { failure } = require('./client');
const { binding, candidate, reserveRequest, pauseSource } = require('./import');
const { rawg } = require('./sources');

async function acquire(prisma, runId, key, limits, signal, source = rawg) {
  const token = randomUUID();
  const start = new Date();
  const result = await prisma.metadataRun.updateMany({
    where: {
      id: runId,
      state: { in: ['RUNNING', 'PAUSED'] },
      OR: [{ leaseUntil: null }, { leaseUntil: { lt: start } }],
    },
    data: {
      state: 'RUNNING',
      failure: null,
      leaseToken: token,
      leaseUntil: new Date(+start + 60_000),
    },
  });
  if (!result.count) throw failure('RUN_UNAVAILABLE');
  try {
    const deadline = AbortSignal.timeout(50_000);
    const cancellation = signal
      ? AbortSignal.any([signal, deadline])
      : deadline;
    const adapter = source(key, {
      signal: cancellation,
      onRateLimit: (delay) => pauseSource(prisma, delay),
      beforeRequest: () => reserveRequest(prisma, runId, limits),
    });
    let run = await prisma.metadataRun.findUniqueOrThrow({
      where: { id: runId },
    });
    let ids = run.scope.ids;
    if (!ids) {
      ids = (await adapter.list(run.scope.page, run.scope.limit)).ids;
      run = await prisma.metadataRun.update({
        where: { id: runId, leaseToken: token },
        data: { scope: { ...run.scope, ids } },
      });
    }
    for (const number of ids.slice(run.cursor)) {
      cancellation.throwIfAborted();
      const externalId = String(number);
      let staged;
      try {
        staged = candidate(runId, await adapter.detail(number));
      } catch (error) {
        if (
          ![
            'SOURCE_MISSING',
            'IDENTITY_CONFLICT',
            'INVALID_SOURCE_TITLE',
            'INVALID_SOURCE_ID',
            'PROVIDER_CONTENT_RESTRICTED',
          ].includes(error.code)
        )
          throw error;
        staged = {
          runId,
          externalId,
          reference: 'https://api.rawg.io/api/games/' + externalId,
          reason: error.code,
          state:
            error.code === 'IDENTITY_CONFLICT' ? 'CONFLICT' : 'REVIEW_REQUIRED',
        };
      }
      await transaction(prisma, async (tx) => {
        const match = await binding(tx, externalId);
        staged.gameId = match.gameId;
        if (match.conflict) {
          staged.state = 'CONFLICT';
          staged.reason = 'IDENTITY_CONFLICT';
          staged.payload = { candidates: match.candidates };
        }
        await tx.metadataCandidate.create({ data: staged });
        await tx.metadataRun.update({
          where: { id: runId, leaseToken: token },
          data: { cursor: { increment: 1 }, updatedAt: new Date() },
        });
      });
    }
    await prisma.metadataRun.update({
      where: { id: runId, leaseToken: token },
      data: { state: 'STAGED', leaseToken: null, leaseUntil: null },
    });
  } catch (error) {
    const reason =
      error.name === 'AbortError' || error.name === 'TimeoutError'
        ? 'INTERRUPTED'
        : error.code && /^[A-Z_]+$/.test(error.code)
          ? error.code
          : 'ACQUISITION_FAILED';
    await prisma.metadataRun.updateMany({
      where: { id: runId, leaseToken: token },
      data: {
        state: 'PAUSED',
        failure: reason,
        leaseToken: null,
        leaseUntil: null,
      },
    });
    throw failure(reason);
  }
}

module.exports = { acquire };
