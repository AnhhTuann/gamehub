import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

for (const width of [1440, 390]) {
  test('live catalog search and filters ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/shop');
    const open = page.getByRole('button', { name: 'Search games' });
    await open.click();
    const input = page.getByLabel('Search titles');
    await input.press('Escape');
    await expect(open).toBeFocused();
    await open.click();
    await input.fill('gamehub multi');
    const game = 'GameHub multi-edition fixture';
    await expect(page.getByRole('dialog').getByText(game)).toBeVisible();
    await input.press('ArrowDown');
    await input.press('Enter');
    await expect(
      page.getByRole('heading', { level: 1, name: game }),
    ).toBeVisible();
    await page.goBack();
    await page.getByLabel('Search catalog').fill('multi-edition');
    const filters = page.getByRole('button', { name: 'Filters', exact: true });
    if (width < 1024) await filters.click();
    for (const [group, option] of [
      ['Genre', 'Fixture A'],
      ['Supported platform', 'Fixture PC'],
      ['Store', 'Fixture Store B'],
    ]) {
      const details = page.locator('details').filter({ hasText: group });
      await details.locator('summary').click();
      await details
        .getByRole('checkbox', { name: new RegExp(option + ' \\(') })
        .check();
    }
    await page.getByLabel('Currency').selectOption('USD');
    await page.getByLabel('Max price').fill('20');
    await page.getByLabel('In stock').check();
    if (width < 1024) await page.getByLabel('Close filters').click();
    await page
      .getByRole('combobox', { name: 'Sort' })
      .selectOption('PRICE_ASC');
    if (width < 1024) await filters.click();
    const apply = page.getByRole('button', { name: 'Apply filters' });
    await apply.click();
    await expect(page).toHaveURL(/storeIds=/);
    await page.reload();
    if (width < 1024) await filters.click();
    await expect(page.getByLabel('Max price')).toHaveValue('20');
    if (width < 1024) await page.keyboard.press('Escape');
    const link = page.getByRole('link', { name: 'View details for ' + game });
    await expect(link).toHaveAttribute('href', /\?sku=/);
    await link.click();
    await expect(
      page
        .getByRole('combobox', { name: 'Edition, platform and store' })
        .locator('option:checked'),
    ).toContainText('Fixture Deluxe');
    await page.goBack();
    if (width < 1024) await filters.click();
    await page.getByLabel('Max price').fill('15');
    await apply.click();
    await expect(page.getByText('No games found.')).toBeVisible();
    await page.goBack();
    await expect(link).toBeVisible();
    await page.goForward();
    await expect(page.getByText('No games found.')).toBeVisible();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page).toHaveURL(/\/shop$/);
    await page.route('**/graphql', (route) =>
      route.request().postData()?.includes('SellingCatalog')
        ? route.abort()
        : route.continue(),
    );
    await page.reload();
    const retry = page.getByText('Retry catalog');
    await expect(retry).toBeVisible();
    await page.unroute('**/graphql');
    await retry.click();
    await expect(page.getByText('Loading catalog…')).toHaveCount(0);
    await expect(page.locator('a[href^="/product/"]').first()).toBeVisible();
  });
}

test('live URL pagination resets on sort', async ({ page }) => {
  const url = new URL(process.env.DATABASE_URL ?? '');
  expect(['localhost', '127.0.0.1']).toContain(url.hostname);
  expect(url.pathname).toBe('/gamehub_test');
  const { PrismaClient } = createRequire(
    new URL('../../backend/package.json', import.meta.url),
  )('@prisma/client');
  const db = new PrismaClient();
  const prefix = 'SyntheticPages' + randomUUID().replaceAll('-', '');
  const data = Array.from({ length: 21 }, (_, i) => ({
    id: randomUUID(),
    title: prefix + i,
  }));
  try {
    await db.game.createMany({ data });
    await page.goto('/shop?search=' + prefix);
    await page.getByText('Next catalog page').click();
    await expect(page).toHaveURL(/after=/);
    await page.reload();
    await expect(page.getByText('First catalog page')).toBeVisible();
    await expect(page.getByText('Next catalog page')).toHaveCount(0);
    await page
      .getByRole('combobox', { name: 'Sort' })
      .selectOption('TITLE_ASC');
    await page.getByText('Apply filters').click();
    await expect(page).not.toHaveURL(/after=/);
    await expect(page.getByText('Next catalog page')).toBeVisible();
  } finally {
    await db.game.deleteMany({
      where: { id: { in: data.map((row) => row.id) } },
    });
    await db.$disconnect();
  }
});
