import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

// Run only against the isolated local fixture stack. Never load provider media.
const phase = process.argv[2] ?? 'after';
assert.ok(['before', 'after'].includes(phase));
const dir = '.cache/040';
await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
try {
  for (const theme of ['dark', 'light']) {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.addInitScript(
      (value) => localStorage.setItem('omniwear-theme', value),
      theme,
    );
    await page.route('**/*', (r) =>
      r.request().url().startsWith('http://127.0.0.1:')
        ? r.continue()
        : r.abort(),
    );
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    for (const route of [
      'shop',
      'home',
      'auth',
      'cart',
      'news',
      'specials',
      'missing',
      'product/42',
      ...(phase === 'after' ? ['design', 'product/141001'] : []),
    ]) {
      const port = route === 'design' ? 3001 : 43173;
      await page.goto(
        'http://127.0.0.1:' + port + '/' + (route === 'home' ? '' : route),
      );
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await page.locator('html').getAttribute('class'), theme);
      if (route === 'design') await page.getByText('Dracula studio').waitFor();
      if (route === 'product/141001')
        await page
          .getByRole('heading', { name: 'Synthetic imported game' })
          .waitFor();
      for (const width of [320, 390, 640, 768, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => done(true)),
              ),
            ),
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        if (overflow > 0)
          console.log('overflow', theme, route, width, overflow);
        if (phase === 'after' && overflow > 0)
          errors.push([route, width, overflow]);
        const capture = (name) =>
          page.screenshot({
            path: dir + '/' + [phase, theme, name, width].join('-') + '.png',
            fullPage: !['nested', 'drawer', 'dialog'].includes(name),
            animations: 'disabled',
          });
        if (
          ['shop', 'design'].includes(route) ||
          [390, 768, 1440].includes(width)
        )
          await capture(route.replace('/', '-'));
        if (route === 'design' && [390, 768, 1440].includes(width)) {
          const trigger = page.getByRole('button', {
            name: 'Dialog',
            exact: true,
          });
          await trigger.press('Enter');
          await capture('dialog');
          const inner = page.getByText('Open login dialog');
          await inner.press('Enter');
          await page.getByLabel('Email Address').waitFor();
          await capture('nested');
          await page.keyboard.press('Escape');
          await page.getByLabel('Email Address').waitFor({ state: 'hidden' });
          assert.equal(
            await inner.evaluate((el) => el === document.activeElement),
            true,
          );
          await page.keyboard.press('Escape');
          await page.getByRole('dialog').waitFor({ state: 'hidden' });
          assert.equal(
            await trigger.evaluate((el) => el === document.activeElement),
            true,
          );
          await page
            .getByRole('button', { name: 'Drawer', exact: true })
            .press('Enter');
          await capture('drawer');
          await page.keyboard.press('Escape');
          await page.getByRole('dialog').waitFor({ state: 'hidden' });
          await page.evaluate(() => window.scrollTo(0, 0));
        }
      }
    }
    console.log(theme, errors);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
