import { Link, useLocation } from 'react-router-dom';
import { CheckCircle2, ShoppingBag } from 'lucide-react';
import { formatMoney } from '../../services/money';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';
import type { ProductSKU } from '../../types';
import { Button } from './Button';

export function verifiedListing(sku: ProductSKU) {
  const money = sku.price?.money;
  return Boolean(
    sku.id &&
      sku.checkoutIssue === null &&
      money?.verification === 'VERIFIED_CURRENCY' &&
      money.currency &&
      money.amount != null &&
      /^\d+(\.\d+)?$/.test(money.amount),
  );
}

export function PurchaseButton({ listing }: { listing: ProductSKU }) {
  const status = useAuthStore((state) => state.status);
  const busy = useCartStore((state) => state.busy);
  const addToCart = useCartStore((state) => state.addToCart);
  const location = useLocation();
  const money = listing.price?.money;
  if (money?.amount == null) return <p>Price unavailable</p>;
  if (!money.currency || money.verification !== 'VERIFIED_CURRENCY')
    return <p>Currency unavailable · {formatMoney(money)}</p>;
  if (!verifiedListing(listing)) return <p>Unavailable for purchase</p>;
  return (
    <div className="grid gap-4">
      <p className="text-2xl font-bold tabular-nums">{formatMoney(money)}</p>
      {!listing.availability?.inStock ? (
        <p className="text-gamehub-danger">Out of stock</p>
      ) : (
        <>
          <p className="flex items-center gap-2 text-sm text-gamehub-green">
            <CheckCircle2 size={16} />
            In stock
          </p>
          {status === 'INITIALIZING' || status === 'REFRESHING' ? (
            <p>Checking session…</p>
          ) : status === 'AUTHENTICATED' ? (
            <Button
              loading={busy}
              size="lg"
              leading={<ShoppingBag size={18} />}
              onClick={() => void addToCart(listing.id)}
            >
              Add to cart
            </Button>
          ) : (
            <Link
              className="action min-h-12 bg-btn-primary text-btn-primary bg-btn-primary-hover"
              to="/auth"
              state={{ from: location.pathname + location.search }}
            >
              Sign in to add
            </Link>
          )}
        </>
      )}
    </div>
  );
}
