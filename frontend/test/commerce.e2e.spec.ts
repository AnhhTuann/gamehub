import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';

const api = process.env.VITE_GRAPHQL_URL ?? 'http://127.0.0.1:4000/graphql';
const productName = 'GameHub development fixture';

async function register(page: Page, name: string) {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Sign up', exact: true }).click();
  await page.getByRole('textbox', { name: 'Display name' }).fill(name);
  const credentials = {
    email: `browser-${randomUUID()}@example.invalid`,
    password: randomUUID(),
  };
  await page
    .getByRole('textbox', { name: 'Email Address' })
    .fill(credentials.email);
  await page.getByLabel('Password').fill(credentials.password);
  await page.getByRole('button', { name: 'JOIN GAME' }).click();
  await expect(page.getByText(`Hi, ${name}`)).toBeVisible();
  return credentials;
}

async function addCatalogGame(page: Page) {
  // RAWG is external metadata. PostgreSQL catalog and commerce requests use the real API.
  await page.route('https://api.rawg.io/**', (route) =>
    route.fulfill({ json: { results: [], next: null } }),
  );
  await page.goto('/shop');
  await page.getByRole('heading', { name: productName, exact: true }).click();
  await expect(page).toHaveURL(/\/product\/[a-f0-9-]{36}$/);
  await expect(
    page.getByRole('heading', {
      name: /^GameHub development fixture$/i,
      level: 1,
    }),
  ).toBeVisible();
  const add = page.getByRole('button', { name: 'Add to cart', exact: true });
  await expect(add).toHaveCount(1);
  await add.click();
  await expect(
    page.getByRole('heading', { name: /^your cart$/i }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Cart, 1 items' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Close cart' }).click();
}

async function catalogStock(page: Page) {
  const response = await page.request.post(api, {
    data: { query: '{ gameByRawgId(rawgId: -1001) { stockQuantity } }' },
  });
  const result = await response.json();
  return result.data.gameByRawgId.stockQuantity as number;
}

test('real cart persists, checkout prices and reserves stock, and cancellation releases it once', async ({
  page,
}) => {
  await register(page, 'Commerce browser');
  const initialStock = await catalogStock(page);
  await addCatalogGame(page);
  await page.goto('/cart');
  await page
    .getByRole('button', { name: `Increase quantity for ${productName}` })
    .click();
  await expect(
    page.getByRole('button', { name: 'Cart, 2 items' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Cart, 2 items' }),
  ).toBeVisible();
  expect(await catalogStock(page)).toBe(initialStock);
  await page.getByRole('link', { name: 'Proceed to Checkout' }).click();
  await expect(page.getByText('Total 25.00 catalog units')).toBeVisible();
  await expect(page.getByRole('textbox', { name: /card|cvv/i })).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Phone' }).fill('000000000');
  await page.getByRole('button', { name: 'Create order' }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid phone');
  await expect(
    page.getByRole('button', { name: 'Cart, 2 items' }),
  ).toBeVisible();
  await page.getByRole('textbox', { name: 'Phone' }).fill('+84 912 345 678');

  let attempts = 0;
  await page.route('**/graphql', async (route) => {
    if (
      route.request().method() !== 'POST' ||
      route.request().postDataJSON().operationName !== 'CreateOrder'
    )
      return route.continue();
    attempts += 1;
    if (attempts === 1) {
      const response = await route.fetch();
      expect((await response.json()).data.createOrder.status).toBe(
        'PENDING_PAYMENT',
      );
      return route.abort('failed');
    }
    return route.continue();
  });
  await page.getByRole('button', { name: 'Create order' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Unable to reach GameHub',
  );
  await expect(
    page.getByRole('button', { name: 'Cart, 2 items' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Create order' }).click();
  await expect(
    page.getByRole('heading', { name: 'Order created' }),
  ).toBeVisible();
  await expect(page.getByText('Awaiting payment')).toBeVisible();
  expect(attempts).toBe(2);
  expect(await catalogStock(page)).toBe(initialStock - 2);

  await page.getByRole('link', { name: 'View your orders' }).click();
  await expect(page.getByText('PENDING_PAYMENT', { exact: true })).toHaveCount(
    1,
  );
  await expect(page.getByText('Quantity 2 · 12.50 per unit')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await expect(page.getByText('CANCELLED', { exact: true })).toBeVisible();
  expect(await catalogStock(page)).toBe(initialStock);
  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.getByText('CANCELLED', { exact: true })).toHaveCount(0);
  await page.goto('/cart');
  await expect(
    page.getByRole('heading', { name: 'Your Cart is Empty' }),
  ).toBeVisible();
});

test('a delayed real cart response cannot cross a browser account change', async ({
  page,
  browser,
}) => {
  const independent = await browser.newContext();
  let resume = () => {};
  try {
    const other = await register(await independent.newPage(), 'Second browser');
    await register(page, 'First browser');
    await addCatalogGame(page);
    let received!: () => void;
    let released!: () => void;
    const deliverySettled = new Promise<void>((resolve) => {
      released = resolve;
    });
    const captured = new Promise<void>((resolve) => {
      received = resolve;
    });
    const suspended = new Promise<void>((resolve) => {
      resume = resolve;
    });
    let intercepted = false;
    await page.route('**/graphql', async (route) => {
      if (
        intercepted ||
        route.request().method() !== 'POST' ||
        route.request().postDataJSON().operationName !== 'MyCart'
      )
        return route.continue();
      intercepted = true;
      const response = await route.fetch();
      expect((await response.json()).data.myCart.items).toHaveLength(1);
      received();
      await suspended;
      try {
        await route.fulfill({ response });
      } finally {
        released();
      }
    });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await captured;

    const switched = await page.evaluate(
      async ({ api, other }) => {
        const response = await fetch(api, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query:
              'mutation($email: String!, $password: String!) { login(email: $email, password: $password) { user { name } } }',
            variables: other,
          }),
        });
        return response.json();
      },
      { api, other },
    );
    expect(switched.data.login.user.name).toBe('Second browser');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByText('Hi, Second browser')).toBeVisible();
    resume();
    await deliverySettled;
    await expect(
      page.getByRole('button', { name: 'Cart, 0 items' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Cart, 0 items' }).click();
    await expect(
      page.getByText('CART IS EMPTY', { exact: true }),
    ).toBeVisible();
  } finally {
    resume();
    await independent.close();
  }
});
