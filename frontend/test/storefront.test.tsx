import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from '../src/App';
import { useCartStore } from '../src/store/useCartStore';
import { anonymousSession, useAuthStore } from '../src/store/useAuthStore';

const guest = () =>
  Response.json({
    errors: [
      { message: 'Not authenticated', extensions: { code: 'UNAUTHENTICATED' } },
    ],
  });

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => guest()),
  );
  useAuthStore.setState({ ...anonymousSession, status: 'INITIALIZING' });
});

afterEach(() => {
  cleanup();
  useAuthStore.setState({ ...anonymousSession, status: 'ANONYMOUS' });
  useCartStore.getState().closeCart();
  vi.unstubAllGlobals();
});

test('unknown route renders the storefront fallback', () => {
  window.history.replaceState({}, '', '/local-test-missing');
  render(<App />);
  expect(
    screen.getByRole('link', { name: /return to homepage/i }),
  ).toBeTruthy();
});

test('cart route renders its empty state', () => {
  window.history.replaceState({}, '', '/cart');
  render(<App />);
  expect(
    screen.getByRole('heading', { name: 'Your Cart is Empty' }),
  ).toBeTruthy();
});

test('Shop shows loading and then an empty internal catalog', async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, options?: RequestInit) =>
      typeof options?.body === 'string' &&
      JSON.parse(options.body).operationName === 'SellingCatalog'
        ? new Promise<Response>((resolve) => {
            finish = resolve;
          })
        : Promise.resolve(guest()),
    ),
  );
  window.history.replaceState({}, '', '/shop');
  render(<App />);
  expect(screen.getByText('Loading catalog…')).toBeTruthy();
  await waitFor(() => expect(finish).toBeTypeOf('function'));
  await act(async () =>
    finish(
      Response.json({
        data: {
          catalogPage: {
            __typename: 'CatalogPage',
            items: [],
            nextCursor: null,
          },
        },
      }),
    ),
  );
  expect(await screen.findByText('No games found.')).toBeTruthy();
});

test('guest cart has no local purchase state or mutation', async () => {
  useAuthStore.setState({ ...anonymousSession, status: 'ANONYMOUS' });
  await useCartStore.getState().addToCart('fixture');
  expect(useCartStore.getState().snapshot).toBeNull();
  expect(useCartStore.getState().isDrawerOpen).toBe(true);
  expect(fetch).not.toHaveBeenCalled();
});

test('legacy storage is cleared and does not authorize the admin route', async () => {
  localStorage.setItem('token', 'legacy-fixture');
  localStorage.setItem('user', JSON.stringify({ role: 'ADMIN' }));
  localStorage.setItem('omniwear-theme', 'dark');
  window.history.replaceState({}, '', '/admin');
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: 'PLAYER 1 LOGIN' }),
  ).toBeTruthy();
  expect(useAuthStore.getState().status).toBe('ANONYMOUS');
  expect(localStorage.getItem('token')).toBeNull();
  expect(localStorage.getItem('user')).toBeNull();
  expect(localStorage.getItem('omniwear-theme')).toBe('dark');
});
