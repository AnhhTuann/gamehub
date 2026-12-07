const { performance } = require('node:perf_hooks');
const { setTimeout: wait } = require('node:timers/promises');
const { runtimePrisma } = require('../database/client');
const { createOrderService, expireBatchSize } = require('./orderService');
const { cleanupSessions, recordHeartbeat } = require('./maintenance');
require('../config');

let stopping = false;
const shutdown = new globalThis.AbortController();
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.once(signal, () => {
    stopping = true;
    shutdown.abort();
  });
}

async function expireBounded(orders) {
  let count = 0;
  const deadline = performance.now() + 30_000;
  for (
    let batch = 0;
    batch < 3 && !stopping && performance.now() < deadline;
    batch += 1
  ) {
    const released = await orders.expire();
    count += released;
    if (released < expireBatchSize) return { count, backlog: false };
  }
  return { count, backlog: true };
}

function log(event, details = {}) {
  process.stdout.write(JSON.stringify({ event, ...details }) + '\n');
}

async function main(mode) {
  const prisma = runtimePrisma();
  try {
    if (mode === 'sessions' || mode === 'sessions-dry-run') {
      const count = await cleanupSessions(prisma, {
        dryRun: mode === 'sessions-dry-run',
      });
      log('session.cleanup_complete', {
        count,
        dryRun: mode === 'sessions-dry-run',
      });
      return;
    }
    const orders = createOrderService(prisma);
    do {
      const started = performance.now();
      try {
        const { count, backlog } = await expireBounded(orders);
        log(
          'order.expiration_complete',
          backlog ? { count, backlog } : { count },
        );
        if (mode !== 'expire' && !stopping) {
          const sessions = await cleanupSessions(prisma);
          if (!backlog)
            await recordHeartbeat(process.env.GAMEHUB_HEARTBEAT_FILE);
          log('maintenance.complete', {
            released: count,
            sessions,
            backlog,
            durationMs: Math.round(performance.now() - started),
          });
          if (backlog && mode === 'tick') process.exitCode = 1;
        }
      } catch (error) {
        log('maintenance.failed');
        if (mode !== 'watch') throw error;
      }
      if (mode === 'watch' && !stopping) {
        await wait(
          Math.max(1000, 60_000 - (performance.now() - started)),
          undefined,
          { signal: shutdown.signal },
        ).catch((error) => {
          if (error.name !== 'AbortError') throw error;
        });
      }
    } while (mode === 'watch' && !stopping);
  } finally {
    await prisma.$disconnect();
  }
}

function run(mode) {
  return main(mode).catch(() => {
    process.exitCode = 1;
  });
}

if (require.main === module) void run(process.argv[2] ?? 'tick');

module.exports = { run };
