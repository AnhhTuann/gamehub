import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { SELLING_CATALOG } from '../graphql/queries';
import { ProductCard } from '../components/common/ProductCard';
import type { Game } from '../types';

export const Shop = () => {
  const [params] = useSearchParams();
  const search = (params.get('search') ?? '').slice(0, 120);
  const [cursor, setCursor] = useState<{ search: string; after: string }>();
  const after = cursor?.search === search ? cursor.after : undefined;
  const { data, error, loading } = useQuery<{
    catalogPage: { items: Game[]; nextCursor: string | null };
  }>(SELLING_CATALOG, { variables: { search, after } });
  const next = data?.catalogPage.nextCursor;

  return (
    <div className="max-w-7xl mx-auto w-full px-4 md:px-6 py-8 flex-1">
      <h1 className="font-pixel text-center mb-10 text-gamehub-purple">GAME CATALOG</h1>
      {loading && <p role="status">Loading catalog…</p>}
      {error && <p role="alert">GameHub catalog unavailable.</p>}
      {data && (data.catalogPage.items.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.catalogPage.items.map(game => <ProductCard key={game.id} product={game} selling />)}
        </div>
      ) : <p>No games found.</p>)}
      <div className="flex gap-5 mt-4">
        {after && <button disabled={loading} onClick={() => setCursor(undefined)}>First catalog page</button>}
        {next && <button disabled={loading} onClick={() => setCursor({ search, after: next })}>Next catalog page</button>}
      </div>
    </div>
  );
};
