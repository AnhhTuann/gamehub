const { randomUUID } = require('node:crypto');
const {
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} = require('node:fs/promises');

const heartbeatMaxAge = 150_000;
const sessionRetention = 7 * 24 * 60 * 60 * 1000;
const sessionBatchSize = 250;

async function workerHealthy(path, now = Date.now()) {
  if (!path) return false;
  try {
    const metadata = await stat(path);
    if (!metadata.isFile() || metadata.size > 128) return false;
    const completedAt = Number((await readFile(path, 'utf8')).trim());
    return (
      Number.isSafeInteger(completedAt) &&
      completedAt > 0 &&
      completedAt <= now &&
      now - completedAt < heartbeatMaxAge
    );
  } catch {
    return false;
  }
}

async function recordHeartbeat(path) {
  if (!path) return;
  const temporary = `${path}.${randomUUID()}`;
  await writeFile(temporary, String(Date.now()), { mode: 0o640, flag: 'wx' });
  try {
    await rename(temporary, path);
  } finally {
    await unlink(temporary).catch(() => {});
  }
}

async function cleanupSessions(
  prisma,
  { dryRun = false, now = Date.now() } = {},
) {
  const cutoff = new Date(now - sessionRetention);
  if (dryRun) {
    return (
      await prisma.authSession.findMany({
        where: { expiresAt: { lt: cutoff } },
        select: { digest: true },
        take: sessionBatchSize,
      })
    ).length;
  }
  return prisma.$executeRaw`
    WITH due AS (
      SELECT digest FROM "AuthSession" WHERE "expiresAt" < ${cutoff}
      ORDER BY "expiresAt", digest LIMIT ${sessionBatchSize} FOR UPDATE SKIP LOCKED
    )
    DELETE FROM "AuthSession" AS session USING due WHERE session.digest = due.digest
  `;
}

module.exports = { cleanupSessions, recordHeartbeat, workerHealthy };
