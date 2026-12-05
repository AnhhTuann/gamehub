const { AppError } = require('../shared/errors');

function createLoginLimit() {
  const windows = new Map();
  return (ip, action) => {
    const now = Date.now();
    const key = action + ':' + ip;
    let window = windows.get(key);
    if (!window || window.until <= now) {
      for (const [entry, value] of windows) {
        if (value.until <= now) windows.delete(entry);
      }
      if (windows.size >= 1000)
        throw new AppError('TOO_MANY_REQUESTS', 'Try again later');
      window = { count: 0, until: now + 60_000 };
      windows.set(key, window);
    }
    window.count += 1;
    if (window.count > (action === 'register' ? 10 : 20)) {
      throw new AppError('TOO_MANY_REQUESTS', 'Try again later');
    }
  };
}

module.exports = { createLoginLimit };
