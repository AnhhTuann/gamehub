const { AppError } = require('../shared/errors');

function createRateLimit({ now = Date.now, maxEntries = 4096 } = {}) {
  const windows = new Map();
  let sweepAt = 0;
  return (key, capacity, weight = 1) => {
    const time = now();
    if (time >= sweepAt) {
      for (const [name, entry] of windows) {
        if (entry.until <= time) windows.delete(name);
      }
      sweepAt = time + 60_000;
    }
    const existing = windows.get(key);
    const entry =
      existing?.until > time ? existing : { used: 0, until: time + 60_000 };
    if (
      (!existing && windows.size >= maxEntries) ||
      entry.used + weight > capacity
    ) {
      const error = new AppError('TOO_MANY_REQUESTS', 'Try again later');
      error.retryAfter = Math.max(
        1,
        Math.ceil(((existing ? entry.until : sweepAt) - time) / 1000),
      );
      throw error;
    }
    entry.used += weight;
    windows.set(key, entry);
  };
}

const accountLimits = Object.freeze({
  createOrder: 12,
  cancelOrder: 24,
  logout: 30,
  logoutAll: 30,
});

module.exports = { accountLimits, createRateLimit };
