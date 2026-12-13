const { Kind, getOperationAST, parse, visit: visitAst } = require('graphql');
const { AppError } = require('../shared/errors');

const limits = Object.freeze({
  body: 16 * 1024,
  document: 8 * 1024,
  variables: 4 * 1024,
  tokens: 1400,
  aliases: 12,
  fields: 160,
  roots: 5,
  depth: 8,
  cost: 24_000,
});

const lists = new Map([
  ['catalogSuggestions', 6],
  ['catalogFacets', 200],
  ['games', 50],
  ['myOrders', 50],
  ['items', 50],
  ['genres', 20],
  ['developers', 20],
  ['publishers', 20],
  ['platforms', 20],
  ['editions', 20],
  ['variants', 20],
  ['externalDeals', 12],
  ['media', 20],
]);

function exceeded() {
  throw new AppError(
    'GRAPHQL_LIMIT_EXCEEDED',
    'GraphQL operation exceeds resource limits',
  );
}

function inspectInput(value, depth = 0) {
  if (depth > 8) exceeded();
  if (typeof value === 'string' && Buffer.byteLength(value) > 4096) exceeded();
  if (Array.isArray(value) && value.length > 50) exceeded();
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) inspectInput(child, depth + 1);
  }
}

function inspectOperation(body, production = false) {
  if (!body || Array.isArray(body) || typeof body.query !== 'string')
    throw new AppError('BAD_REQUEST', 'Expected one GraphQL document');
  if (
    body.operationName != null &&
    (typeof body.operationName !== 'string' || body.operationName.length > 80)
  )
    throw new AppError('BAD_REQUEST', 'Invalid operation name');
  if (
    body.variables != null &&
    (typeof body.variables !== 'object' || Array.isArray(body.variables))
  )
    throw new AppError('BAD_REQUEST', 'Invalid GraphQL variables');
  if (
    Buffer.byteLength(body.query) > limits.document ||
    Buffer.byteLength(JSON.stringify(body.variables ?? {})) > limits.variables
  )
    exceeded();
  inspectInput(body.variables);

  let document;
  try {
    document = parse(body.query, {
      maxTokens: limits.tokens,
      noLocation: true,
    });
  } catch (error) {
    if (/token.*limit|more (?:than|that).*tokens/i.test(error.message))
      exceeded();
    throw new AppError('GRAPHQL_PARSE_FAILED', 'Invalid GraphQL syntax');
  }
  if (
    document.definitions.filter(
      (node) => node.kind === Kind.OPERATION_DEFINITION,
    ).length !== 1
  )
    exceeded();
  const operation = getOperationAST(document, body.operationName);
  if (!operation || operation.operation === 'subscription')
    throw new AppError(
      'OPERATION_RESOLUTION_FAILURE',
      'Unable to select a GraphQL operation',
    );

  visitAst(document, {
    StringValue(node) {
      if (Buffer.byteLength(node.value) > 4096) exceeded();
    },
    ListValue(node) {
      if (node.values.length > 50) exceeded();
    },
  });

  const fragments = new Map(
    document.definitions
      .filter((node) => node.kind === Kind.FRAGMENT_DEFINITION)
      .map((node) => [node.name.value, node.selectionSet]),
  );
  const roots = [];
  let cost = 0;
  let aliases = 0;
  let fields = 0;
  let visits = 0;

  function visit(set, depth, multiplier, stack, allowIntrospection, pageSize) {
    if (!set) return;
    if (depth > (allowIntrospection ? 18 : limits.depth)) exceeded();
    for (const node of set.selections) {
      if (++visits > limits.fields * 4) exceeded();
      if (node.kind === Kind.INLINE_FRAGMENT) {
        visit(
          node.selectionSet,
          depth,
          multiplier,
          stack,
          allowIntrospection,
          pageSize,
        );
      } else if (node.kind === Kind.FRAGMENT_SPREAD) {
        const name = node.name.value;
        if (stack.has(name) || stack.size >= 12) exceeded();
        stack.add(name);
        visit(
          fragments.get(name),
          depth,
          multiplier,
          stack,
          allowIntrospection,
          pageSize,
        );
        stack.delete(name);
      } else {
        const field = node.name.value;
        if (depth === 1) roots.push(field);
        if (node.alias) aliases += 1;
        fields += 1;
        cost += multiplier;
        if (depth === 1) {
          if (field === 'catalogFacets') cost += 12000;
          if (['catalogPage', 'games', 'catalogSuggestions'].includes(field))
            cost += 4800;
        }
        if (
          aliases > limits.aliases ||
          fields > limits.fields ||
          cost > limits.cost
        )
          exceeded();
        if (production && ['__schema', '__type'].includes(field)) exceeded();
        // Only literal sizes enforced by these root paginators lower the items bound.
        const first = node.arguments?.find(
          (arg) => arg.name.value === 'first',
        )?.value;
        const size = first?.kind === Kind.INT ? Number(first.value) : 50;
        const childPageSize =
          depth === 1 &&
          ['catalogPage', 'orderHistory'].includes(field) &&
          size >= 1 &&
          size <= 50
            ? size
            : undefined;
        const listSize =
          field === 'items' && pageSize != null
            ? pageSize
            : (lists.get(field) ?? 1);
        visit(
          node.selectionSet,
          depth + 1,
          multiplier * listSize,
          stack,
          allowIntrospection ||
            (!production &&
              depth === 1 &&
              ['__schema', '__type'].includes(field)),
          childPageSize,
        );
      }
    }
  }
  visit(operation.selectionSet, 1, 1, new Set(), false);
  if (roots.length > (operation.operation === 'mutation' ? 1 : limits.roots))
    exceeded();
  return { cost, roots, mutation: operation.operation === 'mutation' };
}

module.exports = { inspectOperation, limits };
