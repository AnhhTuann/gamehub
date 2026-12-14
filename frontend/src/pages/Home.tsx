import { useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { CATALOG_FACETS } from '../graphql/queries';
import { HeroBanner } from '../components/home/HeroBanner';
import { BrowseGameHub } from '../components/home/BrowseGameHub';
import { Skeleton } from '../components/common/Skeleton';
import { Button } from '../components/common/Button';

function Genres() {
  const { data, loading, error, refetch } = useQuery<{
    catalogFacets: { kind: string; id: string; name: string; count: number }[];
  }>(CATALOG_FACETS, { fetchPolicy: 'no-cache' });
  const genres = data?.catalogFacets.filter((f) => f.kind === 'genreIds') ?? [];
  return (
    <section aria-labelledby="genres">
      <h2 id="genres" className="mb-5">
        Browse by genre
      </h2>
      {loading ? (
        <Skeleton label="Loading genres…" />
      ) : error ? (
        <div role="alert">
          Genres unavailable.{' '}
          <Button variant="outline" onClick={() => void refetch()}>
            Retry genres
          </Button>
        </div>
      ) : !genres.length ? (
        <p role="status">No genres available yet.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {genres.map((g) => (
            <Link
              key={g.id}
              to={'/shop?' + new URLSearchParams({ genreIds: g.id })}
              className="rounded-panel flex items-center gap-3 p-5 bg-theme-card hover:text-accent transition-colors font-semibold wrap-anywhere"
            >
              {g.name}
              <span className="text-theme-muted text-sm font-normal">
                {g.count}
              </span>
              <ArrowUpRight
                className="ml-auto text-accent shrink-0"
                size={18}
              />
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
export function Home() {
  return (
    <div className="frame py-6 sm:py-10 space-y-[var(--section)] pb-16">
      <HeroBanner />
      <Genres />
      <BrowseGameHub />
    </div>
  );
}
