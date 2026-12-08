import { ApolloError, type DocumentNode } from '@apollo/client';
import { create } from 'zustand';
import { client } from '../apollo';
import {
  ADD_TO_CART,
  CREATE_ORDER,
  REMOVE_FROM_CART,
  UPDATE_CART_QUANTITY,
} from '../graphql/mutations';
import { MY_CART } from '../graphql/queries';
import { expireSession, isUnauthenticated } from '../services/session';
import type { SKUIdentity } from '../types';
import type { Money } from '../services/money';
import { useAuthStore } from './useAuthStore';

interface CartSnapshot {
  id: string;
  quote: string;
  totalMoney: Money | null;
  checkoutIssue: string | null;
  items: {
    id: string;
    quantity: number;
    unitMoney: Money;
    lineMoney: Money | null;
    maxQuantity: number;
    sku: SKUIdentity | null;
    game: { id: string; title: string; image?: string };
  }[];
}

export interface OrderSummary {
  id: string;
  status: string;
  totalMoney: Money;
  reservationExpiresAt: string | null;
}

interface CartStore {
  snapshot: CartSnapshot | null;
  isDrawerOpen: boolean;
  busy: boolean;
  error: string | null;
  openCart: () => void;
  closeCart: () => void;
  load: () => Promise<void>;
  addToCart: (skuId: string) => Promise<void>;
  updateQuantity: (cartItemId: string, quantity: number) => Promise<void>;
  removeFromCart: (cartItemId: string) => Promise<void>;
  checkout: (
    customerName: string,
    customerPhone: string,
  ) => Promise<OrderSummary | undefined>;
}

export function commerceError(error: unknown) {
  if (error instanceof ApolloError && error.graphQLErrors.length)
    return error.graphQLErrors[0].message;
  return 'Unable to reach GameHub. Try again.';
}

let generation = 0;
let attempt: { fingerprint: string; key: string } | undefined;
const empty = { snapshot: null, busy: false, error: null, isDrawerOpen: false };

function requestContext(accountId: string) {
  return {
    headers: { 'X-GameHub-Account': accountId },
    queryDeduplication: false,
  };
}

async function readCart(accountId: string) {
  const { data } = await client.query<{ myCart: CartSnapshot }>({
    query: MY_CART,
    fetchPolicy: 'no-cache',
    context: requestContext(accountId),
  });
  return data.myCart;
}

export const useCartStore = create<CartStore>((set, get) => {
  async function perform<T>(
    work: (accountId: string, current: () => boolean) => Promise<T>,
  ) {
    const auth = useAuthStore.getState();
    if (auth.status !== 'AUTHENTICATED' || !auth.user || get().busy) return;
    const { id } = auth.user;
    const epoch = generation;
    const current = () =>
      generation === epoch && useAuthStore.getState().user?.id === id;
    set({ busy: true, error: null });
    try {
      const value = await work(id, current);
      if (current()) return value;
    } catch (error) {
      if (!current()) return;
      if (isUnauthenticated(error)) expireSession();
      else set({ error: commerceError(error) });
    } finally {
      if (current()) set({ busy: false });
    }
  }

  async function change(
    mutation: DocumentNode,
    variables: Record<string, string | number>,
  ) {
    await perform(async (accountId, current) => {
      await client.mutate({
        mutation,
        variables,
        fetchPolicy: 'no-cache',
        context: requestContext(accountId),
      });
      const snapshot = await readCart(accountId);
      if (current()) set({ snapshot });
    });
  }

  return {
    ...empty,
    openCart: () => set({ isDrawerOpen: true }),
    closeCart: () => set({ isDrawerOpen: false }),
    load: async () => {
      await perform(async (accountId, current) => {
        const snapshot = await readCart(accountId);
        if (current()) set({ snapshot });
      });
    },
    addToCart: async (skuId) => {
      set({ isDrawerOpen: true });
      await change(ADD_TO_CART, { skuId, quantity: 1 });
    },
    updateQuantity: async (cartItemId, quantity) => {
      const line = get().snapshot?.items.find((item) => item.id === cartItemId);
      if (line)
        await change(UPDATE_CART_QUANTITY, {
          cartItemId,
          quantity,
          expectedQuantity: line.quantity,
        });
    },
    removeFromCart: (cartItemId) => change(REMOVE_FROM_CART, { cartItemId }),
    checkout: async (customerName, customerPhone) =>
      perform(async (accountId, current) => {
        const snapshot = get().snapshot;
        if (!snapshot?.items.length) return;
        const { quote } = snapshot;
        const fingerprint = JSON.stringify([
          quote,
          customerName.trim(),
          customerPhone.trim(),
        ]);
        if (attempt?.fingerprint !== fingerprint)
          attempt = { fingerprint, key: crypto.randomUUID() };
        try {
          const { data } = await client.mutate<{ createOrder: OrderSummary }>({
            mutation: CREATE_ORDER,
            variables: {
              quote,
              customerName,
              customerPhone,
              idempotencyKey: attempt.key,
            },
            fetchPolicy: 'no-cache',
            context: requestContext(accountId),
          });
          if (!current()) return;
          // The transaction committed. Re-read the cart to reflect any subsequent edits from another tab.
          attempt = undefined;
          try {
            const updated = await readCart(accountId);
            if (current()) set({ snapshot: updated });
          } catch {
            if (current())
              set({
                snapshot: null,
                error: 'Order created. Reload the cart to continue.',
              });
          }
          return data?.createOrder;
        } catch (error) {
          if (
            current() &&
            error instanceof ApolloError &&
            error.graphQLErrors.some(({ extensions }) =>
              ['PRICE_CHANGED', 'OUT_OF_STOCK'].includes(
                String(extensions.code),
              ),
            )
          ) {
            const updated = await readCart(accountId);
            if (current()) set({ snapshot: updated });
          }
          throw error;
        }
      }),
  };
});

useAuthStore.subscribe((state, previous) => {
  if (
    state.user?.id !== previous.user?.id ||
    (!state.user && state.status !== previous.status)
  ) {
    generation += 1;
    attempt = undefined;
    useCartStore.setState(empty);
  }
  if (
    state.status === 'AUTHENTICATED' &&
    (previous.status !== state.status || state.user?.id !== previous.user?.id)
  )
    void useCartStore.getState().load();
});
