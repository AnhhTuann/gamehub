import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

// Run against the seeded gamehub_test API and production preview only.
const dir = '.cache/040b';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const theme of ['dark', 'light']) {
    const page = await browser.newPage({
      baseURL: 'http://127.0.0.1:43173',
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(12000);
    await page.addInitScript(
      (t) => localStorage.setItem('gamehub-theme', t),
      theme,
    );
    const issues = [];
    page.on('pageerror', (e) => issues.push(e.message));
    await page.route('**/*', (r) => {
      const { hostname } = new URL(r.request().url());
      if (
        hostname === '127.0.0.1' ||
        ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(hostname)
      )
        return r.continue();
      issues.push(hostname);
      return r.abort();
    });
    const title = 'GameHub multi-edition fixture';
    const card = page.getByRole('heading', { name: title, exact: true });
    let route;
    for (const width of [320, 390, 640, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      async function capture(name, fullPage = true) {
        await page.evaluate(() => document.fonts.ready);
        const dims = await page.evaluate(() => ({
          viewport: innerWidth,
          content: document.documentElement.scrollWidth,
          panelOverflow: [
            ...document.querySelectorAll('dialog,article,h1,h3'),
          ].some((el) => el.scrollWidth > el.clientWidth + 1),
          headings: document.querySelectorAll('h1').length,
          main: document.querySelectorAll('main').length,
        }));
        if (
          dims.content > width ||
          dims.panelOverflow ||
          dims.main !== 1 ||
          dims.headings !== 1
        )
          issues.push([width, name, dims]);
        await page.screenshot({
          path: dir + '/after-' + theme + '-' + width + '-' + name + '.png',
          fullPage,
          animations: 'disabled',
        });
      }
      await page.goto('/');
      await page.getByRole('heading', { name: 'Explore GameHub' }).waitFor();
      await page.getByRole('article').first().waitFor();
      await page.waitForLoadState('networkidle');
      await capture('home');
      await page.goto('/shop');
      await card.waitFor();
      await page.waitForLoadState('networkidle');
      route = await page
        .getByRole('link', { name: 'View details for ' + title })
        .getAttribute('href');
      await capture('shop');
      if (width === 390 || width === 1440) {
        await card.locator('../..').screenshot({
          path: dir + '/after-' + theme + '-' + width + '-card.png',
        });
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      if (width < 1024) {
        const filters = page.getByRole('button', {
          name: 'Filters',
          exact: true,
        });
        await filters.press('Enter');
        await page.getByRole('dialog').locator('summary').first().click();
        await capture('filters', false);
        await page.keyboard.press('Escape');
        assert.ok(
          await filters.evaluate((el) => document.activeElement === el),
        );
      }
      const search = page.getByLabel('Search games');
      await search.press('Enter');
      const input = page.getByRole('combobox', { name: 'Search titles' });
      await input.fill('gamehub');
      await page.getByRole('listbox').getByRole('option').first().waitFor();
      await input.press('ArrowDown');
      await capture('search', false);
      await input.press('Escape');
      assert.ok(await search.evaluate((el) => document.activeElement === el));
      await page.goto(route);
      const selection = page.getByLabel('Edition, platform and store');
      await selection.waitFor();
      await capture('detail');
      const choice = await selection
        .locator('option')
        .filter({ hasText: 'Fixture Deluxe' })
        .first()
        .getAttribute('value');
      await selection.selectOption(choice);
      await page.getByText('USD 19.99', { exact: true }).waitFor();
      await capture('sku');
      console.log(theme, width, issues.length);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/shop?search=gh-empty-zz-705509');
    await page.getByText('No games found.').waitFor();
    const state = (name) =>
      page.screenshot({
        path: dir + '/after-' + theme + '-390-' + name + '.png',
        animations: 'disabled',
      });
    await state('empty');
    await page.keyboard.press('Tab');
    await state('focus');
    let abort;
    const hold = new Promise((done) => (abort = done));
    await page.route('**/graphql', async (r) => {
      if (!r.request().postData()?.includes('SellingCatalog'))
        return r.fallback();
      await hold;
      return r.abort('failed');
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByText('Loading catalog…').waitFor();
    await state('loading');
    abort();
    await page.getByText('Retry catalog').waitFor();
    await state('error');
    await page.close();
    console.log(theme, issues);
    assert.deepEqual(issues, []);
  }
} finally {
  await browser.close();
}
