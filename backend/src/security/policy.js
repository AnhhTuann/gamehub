const { AppError } = require('../shared/errors');

const self = ['account.read.self', 'order.read.self', 'session.manage.self'];
const roles = new Map([
  ['CUSTOMER', self],
  ['STAFF', self],
  ['WAREHOUSE', self],
  ['ADMIN', [...self, 'admin.view']],
]);

function can(user, permission) {
  return roles.get(user?.role)?.includes(permission) ?? false;
}

function authorize(user, permission) {
  if (!user) throw new AppError('UNAUTHENTICATED', 'Not authenticated');
  if (!can(user, permission))
    throw new AppError('FORBIDDEN', 'Permission denied');
  return user;
}

module.exports = { authorize, can, roles };
