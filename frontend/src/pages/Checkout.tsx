import { cartCurrencyNotice, formatMoney } from '../services/money';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { OrderSuccessModal } from '../components/shop/OrderSuccessModal';
import { useAuthStore } from '../store/useAuthStore';
import { useCartStore, type OrderSummary } from '../store/useCartStore';

export const Checkout = () => {
  const { snapshot, busy, error, checkout, load } = useCartStore();
  const user = useAuthStore((state) => state.user);
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<OrderSummary>();

  if (order) return <OrderSuccessModal order={order} />;
  if (!snapshot?.items.length)
    return (
      <main className="p-8">
        {busy ? (
          <p role="status">Loading cart…</p>
        ) : (
          <p>{error ?? 'Your cart is empty.'}</p>
        )}
        {error && <button onClick={() => void load()}>Reload cart</button>}
        <Link className="block underline" to="/cart">
          Back to cart
        </Link>
      </main>
    );

  return (
    <main className="max-w-5xl mx-auto w-full p-6 md:py-12 text-gamehub-text">
      <h1 className="font-pixel text-xl mb-8">Checkout</h1>
      <form
        className="grid gap-6 md:grid-cols-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (snapshot.checkoutIssue) return;
          const created = await checkout(name, phone);
          if (created) setOrder(created);
        }}
      >
        <section className="bg-gamehub-surface border border-gamehub-border rounded-lg p-6 grid gap-4">
          <h2 className="font-bold">Contact details</h2>
          <label className="grid gap-2">
            Full name
            <input
              required
              maxLength={120}
              className="border rounded p-3 bg-gamehub-bg"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="grid gap-2">
            Phone
            <input
              required
              type="tel"
              maxLength={32}
              className="border rounded p-3 bg-gamehub-bg"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          <p className="text-sm text-gamehub-muted">
            Payments are currently unavailable. This order reserves stock for 15
            minutes.
          </p>
        </section>
        <section className="bg-gamehub-surface border-2 border-gamehub-purple rounded-lg p-6 grid gap-4">
          <h2 className="font-bold">Order summary</h2>
          <ul className="grid gap-2">
            {snapshot.items.map((item) => (
              <li key={item.id}>
                {item.game.title}{item.sku && ` · ${item.sku.edition.name ?? 'Edition unverified'} · ${item.sku.platform?.name ?? 'Platform unverified'} · ${item.sku.store?.name ?? 'Store unverified'}`} × {item.quantity} —{' '}
                {formatMoney(item.lineMoney)}
              </li>
            ))}
          </ul>
          <p className="font-bold">
            Total {formatMoney(snapshot.totalMoney)}
          </p>
          {snapshot.checkoutIssue && <p role="alert">{cartCurrencyNotice(snapshot.checkoutIssue)}</p>}
          {error && <p role="alert">{error}</p>}
          <button
            disabled={
              busy || Boolean(snapshot.checkoutIssue) ||
              snapshot.items.some(
                (item) => item.quantity > item.maxQuantity,
              )
            }
            className="bg-gamehub-purple text-white font-bold rounded px-4 py-3 disabled:opacity-50"
            type="submit"
          >
            {busy ? 'Working…' : 'Create order'}
          </button>
          <Link to="/cart" className="underline">
            Back to cart
          </Link>
        </section>
      </form>
    </main>
  );
};
