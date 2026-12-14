import { useQuery } from '@apollo/client';
import { EXTERNAL_DEALS } from '../graphql/queries';

interface Deal {
  dealId: string;
  title: string;
  storeName: string | null;
  salePrice: string;
  normalPrice: string;
  currency: string;
  url: string;
}

export function Specials() {
  const { data, error, loading } = useQuery<{ externalDeals: Deal[] | null }>(EXTERNAL_DEALS);
  return (
    <div className="max-w-7xl mx-auto w-full px-4 md:px-6 py-10">
      <h1 className="text-title text-gamehub-purple mb-6">External deals</h1>
      <p className="mb-6">Prices from <a href="https://www.cheapshark.com/" className="underline">CheapShark</a>.</p>
      {loading && <p role="status">Loading external deals…</p>}
      {(error || data?.externalDeals === null) && <p role="status">External deals unavailable.</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {data?.externalDeals?.map(deal => (
          <article key={deal.dealId} className="bg-gamehub-surface rounded-lg border border-gamehub-border p-5">
            <h2 className="font-bold">{deal.title}</h2>
            {deal.storeName && <p>{deal.storeName}</p>}
            <p className="my-2">{deal.currency} {deal.salePrice}</p>
            <a className="underline" href={deal.url} target="_blank" rel="noopener noreferrer">View external deal</a>
          </article>
        ))}
      </div>
    </div>
  );
}
