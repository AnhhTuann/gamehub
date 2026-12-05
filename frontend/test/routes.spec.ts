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
    if (route.request().url().startsWith('https://api.rawg.io/')) {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/games/42') {
        return route.fulfill({
          json: {
            id: 42,
            name: 'Browser fixture game',
            description_raw: 'Synthetic',
            rating: 4,
            released: '2025-01-01',
          },
        });
      }
      if (url.pathname === '/api/games/404')
        return route.fulfill({ status: 404, json: {} });
      return route.fulfill({ json: { results: [] } });
    }
    return route.abort();
  });
});

const routes = [
  ['/', 'BROWSE BY CATEGORY'],
  ['/shop', 'NO GAMES FOUND'],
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
