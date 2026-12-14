import { test, expect, type Page } from '@playwright/test';

// Public read-only UI fixtures. The separate live suite owns commerce/session assertions.
const id = '08000000-0000-0000-0000-000000000001';
const title = 'Thành phố trên mây · 星空';
const game = {
  __typename: 'Game',
  id,
  title,
  rawgId: 0,
  matchedSkuId: null,
  publicCover: null,
  coverAttribution: null,
  metadataAttribution: null,
  description: null,
  released: null,
  genre: null,
  rating: 0,
  genres: [],
  media: [],
  catalogPlatforms: [],
  catalogDevelopers: [],
  catalogPublishers: [],
  variants: [],
};
const genre = {
  __typename: 'CatalogFacet',
  kind: 'genreIds',
  name: 'Thử nghiệm',
  id: 'genre:abc',
  count: 7,
};
const catalog = (items: unknown[]) => ({
  catalogPage: { __typename: 'CatalogPage', items, nextCursor: null },
});
type Variables = { id?: number | string; search?: string; after?: string };
async function publicFixture(
  page: Page,
  respond: (name: string, vars: Variables) => unknown,
) {
  await page.route('**/*', async (r) => {
    const request = r.request();
    if (request.url().startsWith('http://127.0.0.1:43173/'))
      return r.continue();
    if (!request.url().endsWith('/graphql')) return r.abort();
    const headers = {
      'access-control-allow-origin': 'http://127.0.0.1:43173',
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type',
    };
    if (request.method() === 'OPTIONS')
      return r.fulfill({ status: 204, headers });
    const { operationName, variables } = request.postDataJSON();
    const data = await respond(operationName, variables);
    if (data === false) return r.abort();
    return r.fulfill({
      headers,
      json: data
        ? { data }
        : {
            errors: [
              { message: 'Guest', extensions: { code: 'UNAUTHENTICATED' } },
            ],
          },
    });
  });
}
test('home loads real field shapes, retries independent errors and links encoded genres', async ({
  page,
}) => {
  let release!: () => void;
  const delay = new Promise<void>((done) => (release = done));
  let stage = 0;
  await publicFixture(page, async (name) => {
    if (name === 'CatalogFacets')
      return stage === 0 ? false : { catalogFacets: [genre] };
    if (name === 'SellingCatalog') {
      await delay;
      return stage === 0 ? false : catalog([]);
    }
  });
  await page.goto('/');
  await expect(page.getByText('Loading catalog…')).toBeVisible();
  await expect(
    page.getByText(/featured|trending|best selling|most popular/i),
  ).toHaveCount(0);
  release();
  await expect(page.getByText('Retry catalog')).toBeVisible();
  stage++;
  await page.getByText('Retry genres').click();
  await expect(
    page.getByRole('link', { name: /Thử nghiệm 7/ }),
  ).toHaveAttribute('href', '/shop?genreIds=genre%3Aabc');
  await page.getByText('Retry catalog').click();
  await expect(page.getByText('No games available yet.')).toBeVisible();
});
test('card uses canonical Game ID, matched SKU, source and missing cover without commerce claims', async ({
  page,
}) => {
  await publicFixture(page, (name) =>
    name === 'CatalogFacets'
      ? { catalogFacets: [] }
      : name === 'SellingCatalog'
        ? catalog([
            {
              ...game,
              metadataAttribution: 'RAWG',
              rating: 4.5,
              matchedSkuId: 'sku:42',
            },
          ])
        : undefined,
  );
  await page.goto('/');
  await expect(page.getByText('No genres available yet.')).toBeVisible();
  const card = page.getByRole('article');
  await expect(card.getByRole('link')).toHaveAttribute(
    'href',
    '/product/' + id + '?sku=sku%3A42',
  );
  await expect(card).toContainText('Cover unavailable');
  await expect(card).toContainText('RAWG rating 4.5/5');
  await expect(card).not.toContainText(/reviews|stock|buy|USD/);
});
test('shop keeps missing IDs, range strings and draft through repeated filters, history and clear', async ({
  page,
}) => {
  let fail = true;
  await publicFixture(page, (name) =>
    name === 'CatalogFacets'
      ? fail
        ? false
        : { catalogFacets: [genre] }
      : name === 'SellingCatalog'
        ? catalog([])
        : undefined,
  );
  await page.goto(
    '/shop?genreIds=missing&genreIds=other&optionSearch=park&sort=TITLE_ASC&currency=KWD&maxPrice=1.230&after=abc',
  );
  await expect(page.getByText('Retry filter options')).toBeVisible();
  fail = false;
  await page.getByText('Retry filter options').click();
  await page.locator('summary').filter({ hasText: 'Genre' }).click();
  await expect(page.getByLabel('missing', { exact: true })).toBeChecked();
  await page.getByLabel(/Thử nghiệm/).check();
  await page.getByLabel('Search catalog').fill('Đêm');
  await expect(page).not.toHaveURL(/search=/);
  await page.getByText('Apply filters', { exact: true }).click();
  const url = new URL(page.url());
  expect(url.searchParams.getAll('genreIds')).toEqual([
    'missing',
    'other',
    'genre:abc',
  ]);
  for (const [key, value] of Object.entries({
    maxPrice: '1.230',
    currency: 'KWD',
    optionSearch: 'park',
    sort: 'TITLE_ASC',
    search: 'Đêm',
  }))
    expect(url.searchParams.get(key)).toBe(value);
  expect(url.searchParams.has('after')).toBeFalsy();
  await page.reload();
  await expect(page.getByLabel('Search catalog')).toHaveValue('Đêm');
  await page.getByRole('button', { name: 'Clear all' }).click();
  await expect(page).toHaveURL(/\/shop$/);
  await page.goBack();
  await expect(page.getByLabel('Max price')).toHaveValue('1.230');
  await page.goForward();
  await expect(page.getByLabel('Max price')).toHaveValue('');
});
test('invalid cursor errors do not silently fetch a different page', async ({
  page,
}) => {
  const calls: Variables[] = [];
  await publicFixture(page, (name, v) => {
    if (name === 'CatalogFacets') return { catalogFacets: [] };
    if (name === 'SellingCatalog') {
      calls.push(v);
      return v.after ? false : catalog([]);
    }
  });
  await page.goto('/shop?search=xyz&after=stale');
  await expect(page.getByRole('alert')).toContainText('cursor');
  expect(calls.map((v) => v.after)).toEqual(['stale']);
  await page.getByText('First catalog page').click();
  await expect(page).toHaveURL(/shop\?search=xyz$/);
  await expect(page.getByText('End of catalog results')).toBeVisible();
});
test('search debounces, hides stale responses and caps accessible suggestions', async ({
  page,
}) => {
  const calls: string[] = [];
  let finish!: () => void;
  const delay = new Promise<void>((done) => (finish = done));
  await publicFixture(page, async (name, v) => {
    if (name === 'SellingCatalog') return catalog([]);
    if (name === 'CatalogFacets') return { catalogFacets: [] };
    if (name === 'CatalogSuggestions') {
      calls.push(v.search!);
      if (v.search === 'old') await delay;
      return {
        catalogSuggestions: Array.from({ length: 8 }, (_, i) => ({
          ...game,
          __typename: 'CatalogSuggestion',
          id: id.slice(0, -1) + i,
          title: v.search + ' ' + i,
        })),
      };
    }
  });
  await page.goto('/shop');
  const opener = page.getByLabel('Search games');
  await opener.click();
  const input = page.getByRole('combobox', { name: 'Search titles' });
  await expect(input).toHaveAttribute('maxlength', '120');
  await input.fill('a');
  await page.waitForTimeout(350);
  expect(calls).toEqual([]);
  await input.fill('ol');
  await input.fill('old');
  await page.waitForTimeout(100);
  expect(calls).toEqual([]);
  await expect.poll(() => calls.length).toBe(1);
  await input.fill('new');
  const options = page.getByRole('option');
  await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(6);
  finish();
  await input.press('ArrowUp');
  await expect(input).toHaveAttribute('aria-activedescendant', 'suggestion-5');
  await expect(options.filter({ hasText: 'old' })).toHaveCount(0);
  await expect(
    page.getByRole('option', { selected: true }).filter({ hasText: 'new 5' }),
  ).toBeVisible();
  await input.press('ArrowDown');
  await expect(input).toHaveAttribute('aria-activedescendant', 'suggestion-0');
  await input.press('Tab');
  await expect(page.getByLabel('Close search')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  expect(calls).toEqual(['old', 'new']);
});
test('search submission keeps unrelated Shop filters and clears the cursor', async ({
  page,
}) => {
  await publicFixture(page, (name) =>
    name === 'SellingCatalog'
      ? catalog([])
      : name === 'CatalogFacets'
        ? { catalogFacets: [] }
        : undefined,
  );
  await page.goto('/shop?genreIds=a&genreIds=b&after=old');
  await page.getByLabel('Search games').click();
  const input = page.getByLabel('Search titles');
  await input.fill('game');
  await input.press('Enter');
  await expect(page).toHaveURL(/genreIds=a&genreIds=b&search=game$/);
});
for (const [route, expected] of [
  [id, id],
  ['external-' + id, id],
  ['42', 42],
  ['external-42', 42],
  ['oops', null],
  ['2147483648', null],
] as const) {
  test('product identity ' + route, async ({ page }) => {
    const calls: Variables[] = [];
    await publicFixture(page, (name, v) => {
      if (name.startsWith('SellingProduct')) {
        calls.push(v);
        return name === 'SellingProduct' ? { game } : { gameByRawgId: game };
      }
    });
    await page.goto('/product/' + route);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      expected ? title : 'GAME NOT FOUND',
    );
    expect(calls.map((v) => v.id)).toEqual(expected ? [expected] : []);
    if (!expected) return;
    await expect(page.getByText('Description not available yet')).toBeVisible();
    await expect(page.getByText('Release date unavailable')).toBeVisible();
    await expect(
      page.getByText('System requirements are not available'),
    ).toBeVisible();
    await expect(page.getByText('Cover unavailable')).toBeVisible();
    await expect(
      page.getByText(/PixelMaster|Reviews|GHz|DirectX|TBA/i),
    ).toHaveCount(0);
  });
}
test('selected SKU must belong to this game, and media must be verified', async ({
  page,
}) => {
  const sku = {
    id: 'verified',
    code: 'A',
    checkoutIssue: null,
    platform: { name: 'PC' },
    store: { name: 'Store' },
    regionCode: 'GLOBAL',
    activation: 'Online',
    availability: { inStock: true },
    edition: { name: 'Standard' },
    price: {
      money: {
        amount: '1.230',
        currency: 'KWD',
        verification: 'VERIFIED_CURRENCY',
      },
    },
  };
  const listing = {
    ...game,
    variants: [sku],
    media: [
      {
        url: 'https://example.invalid/rejected',
        attribution: null,
        verified: false,
      },
    ],
  };
  await publicFixture(page, (name) =>
    name === 'SellingProduct' ? { game: listing } : undefined,
  );
  await page.goto('/product/' + id + '?sku=another-game');
  await expect(page.getByText(/This selection is unavailable/)).toBeVisible();
  await expect(page.getByText('Sign in to add')).toHaveCount(0);
  await expect(page.locator('main img')).toHaveCount(0);
  await page.getByLabel('Edition, platform and store').selectOption('verified');
  await expect(page.getByText('KWD 1.230')).toBeVisible();
  await expect(page.getByText('Sign in to add')).toBeVisible();
  await expect(page).toHaveURL(/sku=verified/);
});

test('narrow layout wraps long Unicode and exposes the real projection credit', async ({
  page,
}) => {
  const label = 'Đường chân trời · ' + 'ThửNghiệm星空'.repeat(12);
  const item = {
    ...game,
    title: label,
    genres: [{ name: 'Adventure', slug: 'adventure' }],
    publicCover: 'https://fixture.invalid/cover',
    coverAttribution: 'Synthetic illustration',
  };
  await publicFixture(page, (name) =>
    name === 'SellingCatalog'
      ? catalog([item])
      : name === 'CatalogFacets'
        ? { catalogFacets: [] }
        : name === 'SellingProduct'
          ? { game: item }
          : undefined,
  );
  await page.setViewportSize({ width: 320, height: 810 });
  await page.goto('/shop');
  const card = page.getByRole('article');
  await expect(card.getByRole('heading')).toHaveText(label);
  await expect(card).toContainText('Cover credit · Synthetic illustration');
  await expect(card).toContainText('Adventure');
  expect(
    await card
      .getByRole('heading')
      .evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.clientHeight >= el.scrollHeight,
      ),
  ).toBe(true);
  await card.getByRole('link').press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(label);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});
test('sorting by price explains missing currency and prevents invalid catalog requests', async ({
  page,
}) => {
  let count = 0;
  await publicFixture(page, (name) => {
    if (name === 'SellingCatalog') {
      count++;
      return catalog([]);
    }
    if (name === 'CatalogFacets') return { catalogFacets: [] };
  });
  await page.goto('/shop?sort=PRICE_ASC&targetPlatformIds=pc');
  await expect(page.getByRole('alert')).toContainText('Choose a currency');
  expect(count).toBe(0);
  await page.getByLabel('Currency').selectOption('JPY');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('No games found.')).toBeVisible();
  expect(count).toBe(1);
  await expect(page).toHaveURL(/targetPlatformIds=pc&currency=JPY/);
});
