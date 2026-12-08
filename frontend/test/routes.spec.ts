import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page, baseURL }) => {
  await page.route('**/*', async (route) => {
    if (route.request().url().startsWith(`${baseURL}/`))
      return route.continue();
    if (new URL(route.request().url()).pathname === '/graphql') {
      const headers = {
        'access-control-allow-origin': baseURL!,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type',
      };
      if (route.request().method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers });
      const operation = route.request().postDataJSON();
      if (operation.operationName === 'SellingCatalog')
        return route.fulfill({
          headers,
          json: {
            data: {
              catalogPage: {
                __typename: 'CatalogPage',
                items: [],
                nextCursor: null,
              },
            },
          },
        });
      if (operation.operationName === 'SellingProductByRawg')
        return route.fulfill({
          headers,
          json: {
            data: {
              gameByRawgId:
                operation.variables.id === 42
                  ? {
                      id: '00000000-0000-0000-0000-000000000042',
                      __typename: 'Game',
                      rawgId: 42,
                      title: 'Browser fixture game',
                      description: 'Synthetic',
                      rating: 4,
                      released: '2025-01-01',
                      price: 0,
                      image: null,
                      metadataAttribution: null,
                      variants: [],
                      genres: [],
                      catalogPlatforms: [],
                      catalogDevelopers: [],
                      catalogPublishers: [],
                      media: [],
                    }
                  : null,
            },
          },
        });
      return route.fulfill({
        headers,
        json: {
          errors: [
            {
              message: 'Not authenticated',
              extensions: { code: 'UNAUTHENTICATED' },
            },
          ],
        },
      });
    }
    return route.abort();
  });
});

const routes = [
  ['/', 'BROWSE BY CATEGORY'],
  ['/shop', 'No games found.'],
  ['/product/42', 'Browser fixture game'],
  ['/product/404', 'GAME NOT FOUND'],
  ['/cart', 'Your Cart is Empty'],
  ['/portal', 'PLAYER 1 LOGIN'],
  ['/unmatched-local-test', 'Lost in Style.'],
] as const;

for (const [route, text] of routes) {
  test(`browser renders ${route}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const response = await page.goto(route);
    expect(response?.ok()).toBeTruthy();
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}
