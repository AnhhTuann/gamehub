const { AppError } = require('../shared/errors');

const self = [
  'account.read.self',
  'order.read.self',
  'session.manage.self',
  'cart.read.self',
  'cart.write.self',
  'order.create.self',
  'order.cancel.self',
];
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

function commerceSession(context, permission) {
  authorize(context.user, permission);
  if (!context.accountBound)
    throw new AppError(
      'UNAUTHENTICATED',
      'Commerce request requires the current account binding',
    );
  return context.session;
}

module.exports = { authorize, can, commerceSession, roles };
