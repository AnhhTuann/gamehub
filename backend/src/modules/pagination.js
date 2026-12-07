const { AppError } = require('../shared/errors');
const { uuid } = require('../shared/validation');

const newest = [{ createdAt: 'desc' }, { id: 'desc' }];

function pageSize(first = 20) {
  if (!Number.isInteger(first) || first < 1 || first > 50)
    throw new AppError('BAD_USER_INPUT', 'Page size must be from 1 to 50');
  return first;
}

async function page(model, { first, after }, where, include) {
  const size = pageSize(first);
  if (after != null) {
    const cursor = await model.findFirst({
      where: { ...where, id: uuid(after, 'cursor') },
      select: { id: true },
    });
    if (!cursor) throw new AppError('BAD_USER_INPUT', 'Invalid cursor');
  }
  const rows = await model.findMany({
    where,
    include,
    orderBy: newest,
    take: size + 1,
    ...(after == null ? {} : { cursor: { id: after }, skip: 1 }),
  });
  const items = rows.slice(0, size);
  return { items, nextCursor: rows.length > size ? items.at(-1).id : null };
}

module.exports = { page, pageSize };
