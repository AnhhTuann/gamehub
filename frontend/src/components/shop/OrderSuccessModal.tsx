import { formatMoney } from '../../services/money';
import { Link } from 'react-router-dom';
import type { OrderSummary } from '../../store/useCartStore';

export function OrderSuccessModal({ order }: { order: OrderSummary }) {
  return (
    <section className="max-w-lg mx-auto my-12 p-8 bg-gamehub-surface border-2 border-gamehub-purple rounded-lg">
      <h1 className="font-pixel text-gamehub-green mb-6">Order created</h1>
      <p className="break-all">Order {order.id}</p>
      <p>
        {order.status === 'PENDING_PAYMENT' ? 'Awaiting payment' : order.status}
      </p>
      <p>Total {formatMoney(order.totalMoney)}</p>
      {order.status === 'PENDING_PAYMENT' && order.reservationExpiresAt && (
        <p>
          Reservation expires{' '}
          {new Date(order.reservationExpiresAt).toLocaleString()}.
        </p>
      )}
      <p className="mb-5">Payments are currently unavailable.</p>
      <Link className="underline" to="/portal">
        View your orders
      </Link>
    </section>
  );
}
