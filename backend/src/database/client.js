const { PrismaClient } = require('@prisma/client');

function runtimePrisma() {
  const url = URL.parse(process.env.DATABASE_URL || '');
  if (!url) return new PrismaClient();
  const bounds = {
    connect_timeout: 4,
    pool_timeout: 3,
    socket_timeout: 12,
    connection_limit: 12,
  };
  for (const [key, maximum] of Object.entries(bounds)) {
    const value = Number(url.searchParams.get(key));
    if (!Number.isInteger(value) || value < 1 || value > maximum)
      url.searchParams.set(key, String(maximum));
  }
  return new PrismaClient({ datasourceUrl: url.toString() });
}

module.exports = { runtimePrisma };
