import { useAuthStore } from '../src/store/useAuthStore';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test } from 'vitest';
import {
  PurchaseButton,
  verifiedListing,
} from '../src/components/common/PurchaseButton';
import { readCatalog } from '../src/services/catalogFilters';
import type { ProductSKU } from '../src/types';

afterEach(() => {
  cleanup();
  useAuthStore.setState(useAuthStore.getInitialState());
});
const sku: ProductSKU = {
  id: 'local',
  code: 'Fixture',
  edition: { name: 'Demo' },
  store: { name: 'Store' },
  platform: { name: 'PC' },
  regionCode: 'GLOBAL',
  activation: 'Local',
  checkoutIssue: null,
  price: {
    money: {
      amount: '1000',
      currency: 'JPY',
      verification: 'VERIFIED_CURRENCY',
    },
  },
  availability: { inStock: true },
};
function show(item: ProductSKU) {
  useAuthStore.setState({ status: 'ANONYMOUS' });
  render(
    <MemoryRouter>
      <PurchaseButton listing={item} />
    </MemoryRouter>,
  );
}
test('verified zero-decimal amount is shown as returned', () => {
  show(sku);
  expect(screen.getByText('JPY 1000')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Sign in to add' })).toBeTruthy();
});
test('missing price and unknown or invalid money cannot auto-select', () => {
  const missing = { ...sku, price: undefined } as unknown as ProductSKU;
  show(missing);
  expect(screen.getByText('Price unavailable')).toBeTruthy();
  expect(verifiedListing(missing)).toBe(false);
  for (const verification of ['UNKNOWN_CURRENCY', 'INVALID_AMOUNT'] as const) {
    expect(
      verifiedListing({
        ...sku,
        price: { money: { ...sku.price.money, verification } },
      }),
    ).toBe(false);
  }
});
test('checkout issue blocks purchase even when inventory exists', () => {
  const item = { ...sku, checkoutIssue: 'PRODUCT_UNAVAILABLE' };
  show(item);
  expect(verifiedListing(item)).toBe(false);
  expect(screen.getByText('Unavailable for purchase')).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
});
test('out of stock has a visible reason without a purchase action', () => {
  show({ ...sku, availability: { inStock: false } });
  expect(screen.getByText('Out of stock')).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
});
test('all range and taxonomy filters reach the query without floating-point price conversion', () => {
  const groups = [
    'genreIds',
    'platformIds',
    'developerIds',
    'publisherIds',
    'targetPlatformIds',
    'storeIds',
    'editionIds',
  ];
  const params = new URLSearchParams(
    'minYear=2020&maxYear=2024&minRating=1.2&maxRating=5&availableOnly=true&sellableOnly=true&currency=KWD&minPrice=0.001&maxPrice=9.999&sort=PRICE_DESC&optionSearch=abc&search=xyz&after=abc',
  );
  for (const key of groups) {
    params.append(key, 'a');
    params.append(key, 'b');
  }
  const parsed = readCatalog(params);
  expect(parsed.error).toBeUndefined();
  expect(parsed).toMatchObject({
    search: 'xyz',
    optionSearch: 'abc',
    sort: 'PRICE_DESC',
    after: 'abc',
    filter: {
      minPrice: '0.001',
      maxPrice: '9.999',
      currency: 'KWD',
      minYear: 2020,
      maxYear: 2024,
      minRating: 1.2,
      maxRating: 5,
      availableOnly: true,
      sellableOnly: true,
    },
  });
  for (const key of groups) expect(parsed.filter[key]).toEqual(['a', 'b']);
});
test.each([
  'sort=PRICE_DESC',
  'minPrice=1',
  'currency=USD&maxPrice=1.001',
  'currency=VND&minPrice=1.1',
  'currency=KWD&minPrice=1.002&maxPrice=1.001',
  'minYear=2022&maxYear=2021',
  'maxRating=5.01',
  'sort=XYZ',
  'currency=XYZ',
  'genreIds=bad!',
  'after=bad!',
  'availableOnly=maybe',
  'search=' + 'a'.repeat(121),
])('reject invalid URL %s', (query) => {
  expect(readCatalog(new URLSearchParams(query)).error).toBeTruthy();
});
