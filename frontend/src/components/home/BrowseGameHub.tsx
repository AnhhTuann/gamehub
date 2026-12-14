import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SELLING_CATALOG } from '../../graphql/queries';
import { ProductCard } from '../common/ProductCard';
import { Skeleton } from '../common/Skeleton';
import { Button } from '../common/Button';
import type { CatalogGame } from '../../types';

export function BrowseGameHub() {
  const { data, loading, error, refetch } = useQuery<{
    catalogPage: { items: CatalogGame[] };
  }>(SELLING_CATALOG, {
    variables: { first: 6 },
    fetchPolicy: 'no-cache',
    notifyOnNetworkStatusChange: true,
  });
  const games = data?.catalogPage.items.slice(0, 6) ?? [];
  return (
    <section aria-labelledby="explore">
      <div className="flex flex-wrap gap-3 items-center justify-between mb-5">
        <h2 id="explore">Explore GameHub</h2>
        <Link
          className="action text-accent min-h-11 hover:underline"
          to="/shop"
        >
          View catalog <ArrowRight size={16} />
        </Link>
      </div>
      {loading ? (
        <Skeleton label="Loading catalog…" />
      ) : error ? (
        <div role="alert">
          GameHub catalog unavailable.{' '}
          <Button variant="outline" onClick={() => void refetch()}>
            Retry catalog
          </Button>
        </div>
      ) : games.length ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <ProductCard key={game.id} product={game} />
          ))}
        </div>
      ) : (
        <p role="status">No games available yet.</p>
      )}
    </section>
  );
}
