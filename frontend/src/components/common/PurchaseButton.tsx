import { formatMoney } from '../../services/money';
import { Link, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';
import type { ProductSKU } from '../../types';

export function PurchaseButton({
  listing,
  className,
}: {
  listing: ProductSKU;
  className: string;
}) {
  const status = useAuthStore((state) => state.status);
  const busy = useCartStore(state => state.busy);
  const addToCart = useCartStore(state => state.addToCart);
  const location = useLocation();
  if (!listing.price.money.currency)
    return <span className="text-gamehub-muted text-xs">Currency unavailable · {formatMoney(listing.price.money)}</span>;
  if (listing.checkoutIssue)
    return <span className="text-gamehub-muted text-xs">Unavailable for purchase</span>;
  if (!listing.availability.inStock)
    return <span className="text-gamehub-danger text-xs">Out of stock</span>;
  if (status === 'INITIALIZING' || status === 'REFRESHING')
    return <span>Checking session…</span>;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-gamehub-text text-sm font-semibold">
        {formatMoney(listing.price.money)}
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
          state={{ from: location.pathname + location.search }}
        >
          Sign in to add
        </Link>
      )}
    </div>
  );
}
