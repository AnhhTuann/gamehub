import { formatMoney } from '../../services/money';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';
import type { Game } from '../../types';

export function PurchaseButton({
  listing,
  className,
}: {
  listing: Game;
  className: string;
}) {
  const status = useAuthStore((state) => state.status);
  const busy = useCartStore(state => state.busy);
  const addToCart = useCartStore(state => state.addToCart);
  const location = useLocation();
  if (!listing.priceMoney?.currency)
    return <span className="text-gamehub-muted text-xs">Currency unavailable · {formatMoney(listing.priceMoney)}</span>;
  if (!listing.stockQuantity)
    return <span className="text-gamehub-danger text-xs">Out of stock</span>;
  if (status === 'INITIALIZING' || status === 'REFRESHING')
    return <span>Checking session…</span>;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-gamehub-green text-sm">
        {formatMoney(listing.priceMoney)}
      </span>
      {status === 'AUTHENTICATED' ? (
        <button
          className={className}
          disabled={busy}
          onClick={() => void addToCart(listing.id)}
        >
          Add to cart
        </button>
      ) : (
        <Link
          className={className}
          to="/auth"
          state={{ from: location.pathname }}
        >
          Sign in to add
        </Link>
      )}
    </div>
  );
}
