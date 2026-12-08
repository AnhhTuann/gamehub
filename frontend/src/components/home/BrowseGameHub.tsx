import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { SELLING_CATALOG } from '../../graphql/queries';
import { ProductCard } from '../common/ProductCard';
import type { Game } from '../../types';

export function BrowseGameHub() {
  const { data, loading, error } = useQuery<{ catalogPage: { items: Game[] } }>(SELLING_CATALOG);
  return (
    <section className="max-w-7xl mx-auto px-4 md:px-6 py-10">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-pixel text-gamehub-purple">Browse GameHub</h2>
        <Link className="underline" to="/shop">View catalog</Link>
      </div>
      {loading && <p role="status">Loading catalog…</p>}
      {error && <p role="alert">GameHub catalog unavailable.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {data?.catalogPage.items.slice(0, 6).map(game => <ProductCard key={game.id} product={game} selling />)}
      </div>
    </section>
  );
}
