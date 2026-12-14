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

test('keyboard navigation, native panels and responsive shell', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/shop');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await skip.waitFor();
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  expect(await skip.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
    'solid',
  );
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(
    page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Catalog' }),
  ).toHaveAttribute('aria-current', 'page');
  for (const width of [1920, 1440, 1024, 768, 640, 390, 320]) {
    await page.setViewportSize({ width, height: 840 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(page.getByRole('contentinfo')).toBeVisible();
    expect(
      await page.getByRole('main').evaluate((el) => el.clientWidth),
    ).toBeLessThanOrEqual(1536);
  }
  for (const name of ['Open menu', 'Cart, 0 items', 'Search games']) {
    const trigger = page.getByRole('button', { name });
    await trigger.press('Enter');
    const panel = page.getByRole('dialog');
    await expect(panel).toBeVisible();
    expect(
      await panel.evaluate(
        (el) =>
          el.contains(document.activeElement) &&
          getComputedStyle(el).animationName === 'none',
      ),
    ).toBe(true);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  }
  await page.getByRole('button', { name: 'Open menu' }).press('Enter');
  await page.getByRole('dialog').getByText('News').press('Enter');
  await expect(page).toHaveURL(/\/news$/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('theme survives reload and blocked storage still mounts', async ({
  page,
}) => {
  await page.goto('/cart');
  await page.getByLabel('Toggle theme').click();
  await page.reload();
  await expect(page.locator('html')).toHaveClass('light');
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Denied');
      },
    }),
  );
  await page.reload();
  await expect(page.locator('html')).toHaveClass('dark');
  await page.getByLabel('Toggle theme').click();
  await expect(page.locator('html')).toHaveClass('light');
});

test('semantic contrast across both palettes', async ({ page }) => {
  await page.goto('/cart');
  const toggle = page.getByLabel('Toggle theme');
  await toggle.waitFor();
  for (const theme of ['dark', 'light']) {
    await expect(page.locator('html')).toHaveClass(theme);
    const ratios = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      function luminance(token: string) {
        const hex = css
          .getPropertyValue('--' + token)
          .trim()
          .replace(/^(white|#fff)$/, '#ffffff');
        if (!/^#[0-9a-f]{6}$/i.test(hex))
          throw Error(token + ' needs an opaque sRGB value');
        return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
          const c = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
          return (
            sum +
            weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
          );
        }, 0.05);
      }
      function ratio(a: string, b: string) {
        const r = luminance(a) / luminance(b);
        return Math.max(r, 1 / r);
      }
      const results: [string, number, number][] = [];
      for (const bg of ['bg-primary', 'bg-card', 'bg-secondary']) {
        for (const fg of [
          'text-primary',
          'text-secondary',
          'text-muted',
          'accent',
          'success',
          'warning',
          'danger',
          'info',
          'focus',
          'border-secondary',
        ]) {
          results.push([
            bg + ' ' + fg,
            ratio(bg, fg),
            ['focus', 'border-secondary'].includes(fg) ? 3 : 4.5,
          ]);
        }
      }
      results.push([
        'primary',
        ratio('btn-primary-bg', 'btn-primary-text'),
        4.5,
      ]);
      return results;
    });
    for (const [pair, ratio, minimum] of ratios)
      expect(ratio, theme + ' ' + pair).toBeGreaterThanOrEqual(minimum);
    await toggle.click();
  }
});
