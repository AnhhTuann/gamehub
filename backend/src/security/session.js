const { createHmac, randomBytes } = require('node:crypto');
const { AppError } = require('../shared/errors');
const { transaction } = require('../database/transaction');
const { roles } = require('./policy');

const lifetime = 8 * 60 * 60 * 1000;

function createSessions(prisma, secret, secure) {
  const name = secure ? '__Host-gamehub_session' : 'gamehub_session';
  const options = { httpOnly: true, sameSite: 'strict', secure, path: '/' };
  const digest = (token) =>
    createHmac('sha256', secret).update(token).digest('hex');

  return {
    async read(req) {
      const token = (req.headers.cookie ?? '')
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(name + '='))
        ?.slice(name.length + 1);
      if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
      const session = await prisma.authSession.findUnique({
        where: { digest: digest(token) },
        include: { user: true },
      });
      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= new Date() ||
        !session.user.isActive ||
        session.role !== session.user.role ||
        !roles.has(session.user.role)
      )
        return null;
      return session;
    },

    async issue(user, context) {
      const token = randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + lifetime);
      await transaction(prisma, async (tx) => {
        const [current] =
          await tx.$queryRaw`SELECT "role", "isActive" FROM "User" WHERE "id" = ${user.id} FOR SHARE`;
        if (!current?.isActive || current.role !== user.role) {
          throw new AppError('UNAUTHENTICATED', 'Invalid credentials');
        }
        if (context.session) {
          await tx.authSession.updateMany({
            where: { digest: context.session.digest, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        await tx.authSession.create({
          data: {
            digest: digest(token),
            userId: user.id,
            role: user.role,
            expiresAt,
          },
        });
      });
      context.res.cookie(name, token, { ...options, expires: expiresAt });
      context.audit('session.created');
      return { user, expiresAt: expiresAt.toISOString() };
    },

    async revoke(context, all = false) {
      if (context.session) {
        await transaction(prisma, (tx) =>
          tx.authSession.updateMany({
            where: {
              ...(all
                ? { userId: context.session.userId }
                : { digest: context.session.digest }),
              revokedAt: null,
            },
            data: { revokedAt: new Date() },
          }),
        );
      }
      context.res.clearCookie(name, options);
      context.audit(all ? 'session.revoked_all' : 'session.logout');
      return true;
    },
  };
}

module.exports = { createSessions };
