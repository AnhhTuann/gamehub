const bcrypt = require('bcrypt');
const { randomBytes } = require('node:crypto');
const { AppError } = require('../shared/errors');
const { transaction } = require('../database/transaction');
const validation = require('../shared/validation');
const { roles } = require('../security/policy');

const dummyHash = bcrypt.hashSync(randomBytes(32).toString('hex'), 10);

function createAuthService(prisma, sessions, limit) {
  function start(context, action) {
    if (!context.browserOrigin)
      throw new AppError('FORBIDDEN', 'Browser origin required');
    limit(context.ip, action);
  }

  return {
    async register({ email, password, name, phone, address }, context) {
      start(context, 'register');
      email = email.trim().toLowerCase();
      validation.email(email);
      validation.password(password);
      validation.text(name, 'name', 120, true);
      validation.text(phone, 'phone', 40);
      validation.text(address, 'address', 500);
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await transaction(prisma, async (tx) => {
        // Serialize registrations for the normalized email without rewriting legacy rows.
        await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${email}, 0))`;
        const collision = await tx.$queryRaw`
          SELECT 1 FROM "User" WHERE lower("email") = lower(${email}) LIMIT 1
        `;
        if (collision.length) {
          throw new AppError(
            'CONFLICT',
            'Unable to register with these credentials',
          );
        }
        return tx.user.create({
          data: {
            email,
            password: hashedPassword,
            name: name.trim(),
            phone,
            address,
            role: 'CUSTOMER',
          },
        });
      });
      context.audit('auth.registration');
      return sessions.issue(user, context);
    },

    async login({ email, password }, context) {
      start(context, 'login');
      validation.text(email, 'email', 254, true);
      validation.text(password, 'password', 1024, true);
      const exact = await prisma.user.findUnique({ where: { email } });
      const candidates = exact
        ? [exact]
        : await prisma.$queryRaw`
            SELECT * FROM "User" WHERE lower("email") = lower(${email.trim()}) LIMIT 2
          `;
      const user = candidates.length === 1 ? candidates[0] : null;
      const matches = await bcrypt.compare(
        password,
        user?.password ?? dummyHash,
      );
      if (
        !matches ||
        !user?.password ||
        !user.isActive ||
        !roles.has(user.role)
      ) {
        context.audit('auth.login_failed');
        throw new AppError('UNAUTHENTICATED', 'Invalid credentials');
      }
      context.audit('auth.login');
      return sessions.issue(user, context);
    },
  };
}

module.exports = { createAuthService };
