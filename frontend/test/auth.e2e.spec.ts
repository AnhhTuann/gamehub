import { randomUUID } from 'node:crypto';
import { expect, Page, test } from '@playwright/test';

async function credentials(page: Page, email: string, password: string) {
  await page.getByRole('textbox', { name: 'Email Address' }).fill(email);
  await page.getByLabel('Password').fill(password);
}

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`real registration, restore and logout at ${viewport.width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    const email = `browser-${randomUUID()}@example.invalid`;
    const password = randomUUID();
    await page.goto('/portal');
    await expect(page).toHaveURL(/\/auth$/);
    await page.getByRole('button', { name: 'Sign up', exact: true }).click();
    await page
      .getByRole('textbox', { name: 'Display name' })
      .fill('Browser customer');
    await credentials(page, email, password);
    await page.getByRole('button', { name: 'JOIN GAME' }).click();
    await expect(page).toHaveURL(/\/portal$/);
    await expect
      .poll(async () =>
        (await context.cookies()).some(
          (cookie) => cookie.name === 'gamehub_session' && cookie.httpOnly,
        ),
      )
      .toBe(true);

    if (viewport.width === 1280) {
      await page.route('**/graphql', (route) => route.abort('failed'), {
        times: 1,
      });
      await page.reload();
      await expect(page.getByRole('alert')).toContainText(
        'Unable to verify your session',
      );
      await page.getByRole('button', { name: 'Try again' }).click();
    } else {
      await page.reload();
    }
    await expect(page.getByText('NO ORDERS FOUND')).toBeVisible();
    await page.goto('/admin');
    await expect(page.getByRole('alert')).toContainText('don’t have access');
    await page.goto('/portal');
    if (viewport.width < 768)
      await page.getByRole('button', { name: 'Portal menu' }).click();
    await page
      .getByRole('button', { name: 'Sign Out', exact: true })
      .last()
      .click();
    await expect(page).toHaveURL(/\/auth$/);
    expect(
      (await context.cookies()).some(
        (cookie) => cookie.name === 'gamehub_session',
      ),
    ).toBe(false);

    await credentials(page, email, 'wrong-session-password');
    await page.getByRole('button', { name: 'PRESS START (LOGIN)' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid credentials');
    await credentials(page, email, password);
    await page.getByRole('button', { name: 'PRESS START (LOGIN)' }).click();
    await expect(page).toHaveURL(/\/portal$/);
    await expect(page.getByText('NO ORDERS FOUND')).toBeVisible();
    expect(
      await page.evaluate(() =>
        ['token', 'user'].map((key) => localStorage.getItem(key)),
      ),
    ).toEqual([null, null]);
  });
}

test('changing accounts in one browser clears the old identity', async ({
  page,
}) => {
  const password = randomUUID();
  async function register(name: string) {
    await page.getByRole('button', { name: 'Sign up', exact: true }).click();
    await page.getByRole('textbox', { name: 'Display name' }).fill(name);
    await credentials(
      page,
      `browser-${randomUUID()}@example.invalid`,
      password,
    );
    await page.getByRole('button', { name: 'JOIN GAME' }).click();
    await expect(page).toHaveURL(/\/portal$/);
    await expect(page.getByText(`Hi, ${name}`)).toBeVisible();
  }
  await page.goto('/auth');
  await register('Previous player');
  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await register('Current player');
  await expect(page.getByText('Hi, Previous player')).toHaveCount(0);
});
