export const groups = {
  genreIds: 'Genre',
  platformIds: 'Supported platform',
  developerIds: 'Developer',
  publisherIds: 'Publisher',
  targetPlatformIds: 'SKU platform',
  storeIds: 'Store',
  editionIds: 'Edition',
};
export const ranges = {
  minYear: 'From year',
  maxYear: 'Until year',
  minRating: 'Min rating',
  maxRating: 'Max rating',
  minPrice: 'Min price',
  maxPrice: 'Max price',
};
export const flags = {
  availableOnly: 'In stock',
  sellableOnly: 'Verified listing',
};
export const sorts = [
  'RELEVANCE',
  'NEWEST',
  'TITLE_ASC',
  'TITLE_DESC',
  'RATING_DESC',
  'RELEASE_DATE_ASC',
  'RELEASE_DATE_DESC',
  'PRICE_ASC',
  'PRICE_DESC',
];
export const currencies = ['USD', 'VND', 'EUR', 'JPY', 'KWD'];
export type Facet = { kind: string; id: string; name: string; count: number };

// Prices stay as strings on the wire. Compare thousandths exactly for local validation.
function price(value: string, currency: string) {
  if (value.length > 660 || !/^\d+(\.\d+)?$/.test(value)) return null;
  const [major, decimal = ''] = value.split('.');
  const places =
    currency === 'KWD' ? 3 : ['JPY', 'VND'].includes(currency) ? 0 : 2;
  if (/[1-9]/.test(decimal.slice(places))) return null;
  const units = BigInt(major + decimal.padEnd(3, '0').slice(0, 3));
  return units <= 1000000000n ? units : null;
}
export function readCatalog(params: URLSearchParams) {
  const value = (k: string) => params.get(k) ?? '';
  const search = value('search'),
    optionSearch = value('optionSearch'),
    sort = value('sort') || sorts[0],
    currency = value('currency');
  const after = value('after') || undefined;
  const filter: Record<string, string | string[] | number | boolean> = {};
  const errors: string[] = [];
  if (!sorts.includes(sort)) errors.push('Choose a valid sort order.');
  if (currency && !currencies.includes(currency))
    errors.push('Choose a supported currency.');
  if (
    search.length > 120 ||
    optionSearch.length > 120 ||
    /[\0]/.test(search + optionSearch)
  )
    errors.push('Use up to 120 characters for each search.');
  if (currency) filter.currency = currency;
  for (const [key, label] of Object.entries(groups)) {
    const ids = params.getAll(key);
    if (
      ids.length > 10 ||
      ids.some((id) => !/^[-a-zA-Z0-9_:]{1,128}$/.test(id))
    )
      errors.push('Check ' + label + ' IDs and select up to ten.');
    if (ids.length) filter[key] = ids;
  }
  for (const [key, label] of Object.entries(flags)) {
    if (params.has(key) && !['true', 'false'].includes(value(key)))
      errors.push('Check ' + label + '.');
    if (value(key) === 'true') filter[key] = true;
  }
  for (const field of ['Year', 'Rating']) {
    const year = field === 'Year';
    const low = year ? 1 : 0,
      high = year ? 9999 : 5;
    const min = 'min' + field,
      max = 'max' + field;
    for (const key of [min, max]) {
      if (!value(key)) continue;
      const n = Number(value(key));
      if (
        !(year ? /^\d+$/ : /^\d+(\.\d+)?$/).test(value(key)) ||
        n < low ||
        n > high
      )
        errors.push(field + ' must be between ' + low + ' and ' + high + '.');
      filter[key] = n;
    }
    if ((filter[min] ?? low) > (filter[max] ?? high))
      errors.push('Minimum ' + field.toLowerCase() + ' exceeds maximum.');
  }
  const lower = value('minPrice'),
    upper = value('maxPrice');
  if (!currency && (lower || upper || sort.startsWith('PRICE')))
    errors.push('Choose a currency for price filters and sorting.');
  if (currency) {
    const a = price(lower || '0', currency),
      b = price(upper || '1000000', currency);
    if (a === null || b === null)
      errors.push(
        'Use a price from 0 to 1,000,000 with valid ' +
          currency +
          ' precision.',
      );
    else if (a > b) errors.push('Minimum price exceeds maximum.');
  }
  if (lower) filter.minPrice = lower;
  if (upper) filter.maxPrice = upper;
  if (
    after &&
    (!/^[\w-]{1,512}$/.test(after) || params.getAll('after').length > 1)
  )
    errors.push('Invalid catalog cursor. Return to the first page.');
  return { search, optionSearch, sort, after, filter, error: errors[0] };
}
