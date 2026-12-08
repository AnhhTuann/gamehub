const { cheapshark } = require('./sources');

function createDealFeed(enabled = process.env.CHEAPSHARK_ENABLED === 'true') {
  let current;
  let expiresAt = 0;
  return () => {
    if (!enabled) return null;
    if (Date.now() >= expiresAt) {
      expiresAt = Date.now() + 60_000;
      current = cheapshark().catch((error) => {
        expiresAt = Math.max(expiresAt, Date.now() + (error.retryAfter || 0));
        return null;
      });
    }
    return current;
  };
}

module.exports = { createDealFeed };
