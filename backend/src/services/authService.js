const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { AppError } = require('../shared/errors');
const validation = require('../shared/validation');

function createAuthService(prisma, jwtSecret) {
  function issueSession(user) {
    const token = jwt.sign({ userId: user.id, role: user.role }, jwtSecret, {
      algorithm: 'HS256',
      expiresIn: '7d',
    });
    return { token, user };
  }

  return {
    async register({ email, password, name, phone, address }) {
      validation.email(email);
      validation.password(password, 8);
      validation.text(name, 'name', 120, true);
      validation.text(phone, 'phone', 40);
      validation.text(address, 'address', 500);
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: { email, password: hashedPassword, name, phone, address },
      });
      return issueSession(user);
    },

    async login({ email, password }) {
      validation.email(email);
      validation.password(password, 1);
      const user = await prisma.user.findUnique({ where: { email } });
      if (
        !user?.password ||
        !(await bcrypt.compare(password, user.password)) ||
        !user.isActive
      ) {
        throw new AppError('UNAUTHENTICATED', 'Invalid credentials');
      }
      return issueSession(user);
    },
  };
}

module.exports = { createAuthService };
