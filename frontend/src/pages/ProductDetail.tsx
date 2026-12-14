import { useState } from 'react';
import { useQuery } from '@apollo/client';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, Layers } from 'lucide-react';
import { SELLING_PRODUCT, SELLING_PRODUCT_BY_RAWG } from '../graphql/queries';
import { Artwork } from '../components/common/Artwork';
import { Button } from '../components/common/Button';
import {
  PurchaseButton,
  verifiedListing,
} from '../components/common/PurchaseButton';
import { Skeleton } from '../components/common/Skeleton';
import type { CatalogGame, ProductSKU } from '../types';

export function parseProductId(route: string) {
  const id = route.replace(/^external-/, '');
  if (/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return id;
  if (/^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2147483647) return Number(id);
  return null;
}

function Gallery({ game }: { game: CatalogGame }) {
  const [index, setIndex] = useState(0);
  // The public media resolver already requires displayAllowed and verified.
  const images = (game.media ?? []).filter(
    (m) => m.verified && m.url.startsWith('https://'),
  );
  const current = images[index] ?? images[0];
  return (
    <figure className="min-w-0">
      <div className="aspect-video rounded-panel overflow-hidden">
        <Artwork
          identity={game.id}
          priority
          title={game.title}
          url={current?.url}
        />
      </div>
      {current?.attribution && (
        <figcaption className="text-sm text-theme-muted mt-2">
          Image credit · {current.attribution}
        </figcaption>
      )}
      {images.length > 1 && (
        <div className="flex flex-wrap gap-3 mt-4">
          {images.map((m, i) => (
            <button
              key={i}
              aria-pressed={m === current}
              aria-label={'Show image ' + (i + 1) + ' of ' + images.length}
              className="rounded-control bg-theme-secondary w-20 aspect-video overflow-hidden aria-pressed:ring-2 ring-accent"
              onClick={() => setIndex(i)}
            >
              <img
                loading="lazy"
                src={m.url}
                alt=""
                className="size-full object-contain"
              />
            </button>
          ))}
        </div>
      )}
    </figure>
  );
}

function variantTitle(sku: ProductSKU) {
  return [
    sku.edition.name ?? 'Edition unverified',
    sku.platform?.name ?? 'Platform unverified',
    sku.store?.name ?? 'Store unverified',
  ].join(' · ');
}

export function SKUSelection({ listing }: { listing: CatalogGame }) {
  const choices = listing.variants ?? [];
  const [params, setParams] = useSearchParams();
  const [inspected, setInspected] = useState('');
  const requested = params.getAll('sku').length > 1 ? '' : params.get('sku');
  const candidate =
    requested !== null
      ? choices.find((s) => s.id === requested)
      : choices.length === 1
        ? choices[0]
        : undefined;
  const selected =
    choices.find((s) => s.id === inspected && s.id === requested) ??
    (candidate && verifiedListing(candidate) ? candidate : undefined);
  const unavailable = requested !== null && !selected;
  return (
    <section className="min-w-0 rounded-panel bg-theme-card p-5 sm:p-7 space-y-4">
      <h2 className="text-xl flex items-center gap-2">
        <Layers className="text-accent" size={20} />
        Editions
      </h2>
      {!choices.length ? (
        <p>Not available for purchase</p>
      ) : (
        <>
          <label className="block text-sm font-medium">
            Edition, platform and store
            <select
              className="field mt-2 min-w-0"
              value={selected?.id ?? ''}
              onChange={(e) => {
                const sku = choices.find((s) => s.id === e.target.value);
                if (!sku) return;
                // A blocked option can be inspected, but never auto-selected from a URL.
                setInspected(verifiedListing(sku) ? '' : sku.id);
                const next = new URLSearchParams(params);
                next.set('sku', sku.id);
                setParams(next, { replace: true });
              }}
            >
              <option value="" disabled>
                Select a variant
              </option>
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {variantTitle(s)} · {s.code}
                </option>
              ))}
            </select>
          </label>
          <div role="status" className="space-y-4">
            {unavailable && (
              <p className="text-sm text-[var(--warning)]">
                This selection is unavailable. Choose another edition.
              </p>
            )}
            {selected ? (
              <>
                <div className="space-y-1 text-sm text-theme-secondary">
                  <p className="font-semibold text-theme-primary">
                    {variantTitle(selected)}
                  </p>
                  <p>Region · {selected.regionCode ?? 'Unverified'}</p>
                  <p>Activation · {selected.activation ?? 'Unverified'}</p>
                  <p>SKU · {selected.code}</p>
                </div>
                <PurchaseButton listing={selected} />
              </>
            ) : choices.length === 1 && !verifiedListing(choices[0]) ? (
              <PurchaseButton listing={choices[0]} />
            ) : (
              <p className="text-sm text-theme-secondary">
                Select an edition to check price and availability.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function release(value?: string) {
  if (
    value &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  )
    return value;
  return 'Release date unavailable';
}
const names = (items?: { name: string }[]) =>
  items
    ?.map((item) => item.name)
    .filter(Boolean)
    .join(', ');
function Details({ game }: { game: CatalogGame }) {
  const metadata = [
    ['Genre', names(game.genres) || game.genre?.name],
    ['Platform', names(game.catalogPlatforms)],
    ['Developer', names(game.catalogDevelopers)],
    ['Publisher', names(game.catalogPublishers)],
    ['Release date', release(game.released)],
  ];
  return (
    <>
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 mb-6 text-sm text-theme-secondary"
      >
        <Link className="underline" to="/">
          Home
        </Link>
        <ChevronRight size={14} />
        <Link className="underline" to="/shop">
          Catalog
        </Link>
      </nav>
      <div className="grid lg:grid-cols-[1.25fr_1fr] lg:grid-rows-[auto_1fr] gap-7 xl:gap-12 items-start">
        <Gallery game={game} />
        <div className="min-w-0 space-y-6 lg:row-span-2">
          <h1>{game.title}</h1>
          <dl className="grid gap-3 text-sm">
            {metadata.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[6rem_1fr] gap-3">
                <dt className="text-theme-muted">{label}</dt>
                <dd className="font-medium">{value || 'Not available'}</dd>
              </div>
            ))}
          </dl>
          {game.metadataAttribution && (
            <div className="flex flex-wrap gap-3 text-sm text-theme-secondary">
              {game.metadataAttribution === 'RAWG' ? (
                <a href="https://rawg.io/" className="underline">
                  Metadata from RAWG
                </a>
              ) : (
                <span>Metadata from {game.metadataAttribution}</span>
              )}
              {game.rating > 0 && (
                <span>
                  {game.metadataAttribution} rating · {game.rating}/5
                </span>
              )}
            </div>
          )}
          <SKUSelection listing={game} />
        </div>
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-2">
          <h2>About this game</h2>
          <p className="leading-7 whitespace-pre-wrap text-theme-secondary">
            {game.description?.trim() || 'Description not available yet'}
          </p>
          <h2 className="text-xl pt-4">System requirements</h2>
          <p className="text-theme-secondary">
            System requirements are not available
          </p>
        </div>
      </div>
    </>
  );
}
export function ProductDetail() {
  const { id: route = '' } = useParams();
  const id = parseProductId(route);
  const { data, error, loading, refetch } = useQuery<{
    game?: CatalogGame | null;
    gameByRawgId?: CatalogGame | null;
  }>(typeof id === 'number' ? SELLING_PRODUCT_BY_RAWG : SELLING_PRODUCT, {
    variables: { id },
    skip: id === null,
    fetchPolicy: 'no-cache',
  });
  const game =
    id === null
      ? null
      : typeof id === 'number'
        ? data?.gameByRawgId
        : data?.game;
  return (
    <div className="frame py-8 lg:py-12 wrap-anywhere">
      {loading ? (
        <Skeleton label="Loading game…" />
      ) : error ? (
        <div role="alert">
          Catalog unavailable.{' '}
          <Button onClick={() => void refetch()}>Retry game</Button>
        </div>
      ) : game ? (
        <Details key={game.id} game={game} />
      ) : (
        <div className="space-y-6">
          <h1>GAME NOT FOUND</h1>
          <Link className="text-accent underline" to="/shop">
            Back to catalog
          </Link>
        </div>
      )}
    </div>
  );
}
