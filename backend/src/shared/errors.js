const { unwrapResolverError } = require('@apollo/server/errors');

class AppError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const protocolErrors = new Map([
  ['BAD_USER_INPUT', 'Invalid input'],
  ['BAD_REQUEST', 'Invalid GraphQL request'],
  ['GRAPHQL_PARSE_FAILED', 'Invalid GraphQL syntax'],
  ['GRAPHQL_VALIDATION_FAILED', 'GraphQL document failed validation'],
  ['OPERATION_RESOLUTION_FAILURE', 'Unable to select a GraphQL operation'],
  ['PERSISTED_QUERY_NOT_FOUND', 'PersistedQueryNotFound'],
  ['PERSISTED_QUERY_NOT_SUPPORTED', 'PersistedQueryNotSupported'],
]);

function publicError(error, protocolCode) {
  if (error instanceof AppError)
    return { code: error.code, message: error.message };
  if (error?.code === 'P2002')
    return { code: 'CONFLICT', message: 'Record already exists' };
  if (error?.code === 'P2025')
    return { code: 'NOT_FOUND', message: 'Record not found' };
  const message = protocolErrors.get(protocolCode);
  if (message) return { code: protocolCode, message };
  return { code: 'INTERNAL_SERVER_ERROR', message: 'Internal server error' };
}

function formatGraphqlError(formatted, error) {
  const { code, message } = publicError(
    unwrapResolverError(error),
    formatted.path ? undefined : formatted.extensions?.code,
  );
  return { ...formatted, message, extensions: { code } };
}

module.exports = { AppError, formatGraphqlError };
