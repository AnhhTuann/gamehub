const { setTimeout, clearTimeout } = require('node:timers');

function createReadiness(prisma, timeoutMs) {
  let pending;
  return async function ready() {
    // Concurrent probes share one query, including while a timed-out query is still pending.
    pending ??= Promise.resolve()
      .then(() => prisma.$queryRaw`SELECT 1 FROM "Inventory" LIMIT 0`)
      .then(
        () => true,
        () => false,
      )
      .finally(() => {
        pending = undefined;
      });

    let timer;
    try {
      return await Promise.race([
        pending,
        new Promise((resolve) => {
          timer = setTimeout(resolve, timeoutMs, false);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
}

module.exports = { createReadiness };
