import { useQuery } from '@apollo/client';
import { Link, useLocation } from 'react-router-dom';
import { SELLING_CATALOG } from '../../graphql/queries';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';
import type { Game } from '../../types';

export function useSellingCatalog() {
  return useQuery<{ games: Game[] }>(SELLING_CATALOG);
}

export function PurchaseButton({
  product,
  className,
}: {
  product: Game;
  className: string;
}) {
  const { data, loading, error } = useSellingCatalog();
  const status = useAuthStore((state) => state.status);
  const { busy, addToCart } = useCartStore();
  const location = useLocation();
  const listing = data?.games.find(
    (game) =>
      game.id === product.id ||
      (product.rawgId > 0 && game.rawgId === product.rawgId),
  );
  if (!listing)
    return (
      <span className="text-gamehub-muted text-xs">
        {loading
          ? 'Checking availability…'
          : error
            ? 'Catalog unavailable'
            : 'Not available for purchase'}
      </span>
    );
  if (!listing.stockQuantity)
    return <span className="text-gamehub-danger text-xs">Out of stock</span>;
  if (status === 'INITIALIZING' || status === 'REFRESHING')
    return <span>Checking session…</span>;

  return (
    <div className="flex flex-col gap-2">
      <span className="text-gamehub-green text-sm">
        {listing.price.toFixed(2)} catalog units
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
