import { act, cleanup, render, screen } from '@testing-library/react';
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
  useCartStore.getState().clearCart();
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

test('Shop shows loading and then an empty catalog with an external fixture', async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url.includes('/graphql')
        ? Promise.resolve(guest())
        : new Promise<Response>((resolve) => {
            finish = resolve;
          }),
    ),
  );
  window.history.replaceState({}, '', '/shop');
  const { container } = render(<App />);
  expect(container.querySelectorAll('.animate-pulse')).toHaveLength(6);
  await act(async () => finish(Response.json({ results: [] })));
  expect(await screen.findByText('NO GAMES FOUND')).toBeTruthy();
});

test('Zustand cart keeps one line and removes it by game id', () => {
  const game = { id: 'fixture', title: 'Fixture', price: 12.5 };
  const { addToCart, removeFromCart, cartTotal } = useCartStore.getState();
  addToCart(game);
  addToCart(game);
  expect(cartTotal()).toBe(12.5);
  expect(useCartStore.getState().isDrawerOpen).toBe(true);
  removeFromCart(game.id);
  expect(cartTotal()).toBe(0);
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
