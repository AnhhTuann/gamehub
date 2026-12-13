import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { CATALOG_FACETS, SELLING_CATALOG } from '../graphql/queries';
import { ProductCard } from '../components/common/ProductCard';
import type { Game } from '../types';

const groups = {
  genreIds: 'Genre',
  platformIds: 'Supported platform',
  developerIds: 'Developer',
  publisherIds: 'Publisher',
  targetPlatformIds: 'SKU platform',
  storeIds: 'Store',
  editionIds: 'Edition',
};
const ranges = {
  minYear: 'From year',
  maxYear: 'Until year',
  minRating: 'Min rating',
  maxRating: 'Max rating',
  minPrice: 'Min price',
  maxPrice: 'Max price',
};
const flags = { availableOnly: 'In stock', sellableOnly: 'Verified listing' };
const sorts = [
  'RELEVANCE',
  'NEWEST',
  'TITLE_ASC',
  'TITLE_DESC',
  'RATING_DESC',
  'RELEASE_DATE_ASC',
  'RELEASE_DATE_DESC',
  'PRICE_ASC',
  'PRICE_DESC',
];
const currencies = ['USD', 'VND', 'EUR', 'JPY', 'KWD'];
type Facet = { kind: string; id: string; name: string; count: number };
const control =
  'block w-full mt-1 rounded border border-gamehub-border p-2 bg-gamehub-surface text-gamehub-text';

export function Shop() {
  const [params, setParams] = useSearchParams();
  const search = (params.get('search') ?? '').slice(0, 120);
  const optionSearch = (params.get('optionSearch') ?? '').slice(0, 120);
  const after = params.get('after') || undefined;
  const sort = sorts.find((value) => value === params.get('sort')) ?? sorts[0];
  const filter: Record<string, string | string[] | number | boolean> = {};
  for (const key of Object.keys(groups)) {
    const ids = [...new Set(params.getAll(key))];
    if (ids.length) filter[key] = ids;
  }
  for (const key of Object.keys(flags))
    if (params.get(key) === 'true') filter[key] = true;
  for (const key of Object.keys(ranges)) {
    const value = params.get(key);
    if (value) filter[key] = key.endsWith('Price') ? value : Number(value);
  }
  if (params.get('currency')) filter.currency = params.get('currency')!;
  const badPrice =
    !filter.currency &&
    (filter.minPrice != null ||
      filter.maxPrice != null ||
      sort.startsWith('PRICE'));
  const invalid =
    badPrice ||
    Object.values(filter).some((value) =>
      Array.isArray(value)
        ? value.length > 10 ||
          value.some((id) => !/^[-a-zA-Z0-9_:]{1,128}$/.test(id))
        : typeof value === 'number' && !Number.isFinite(value),
    );
  const facets = useQuery<{ catalogFacets: Facet[] }>(CATALOG_FACETS, {
    variables: { search, filter, optionSearch },
    skip: invalid,
    fetchPolicy: 'no-cache',
  });
  const options = facets.data?.catalogFacets ?? [];
  const { data, loading, error, refetch } = useQuery<{
    catalogPage: { items: Game[]; nextCursor: string | null };
  }>(SELLING_CATALOG, {
    variables: { search, after, filter, sort },
    skip: invalid,
    fetchPolicy: 'no-cache',
  });
  const next = data?.catalogPage.nextCursor;
  function go(cursor?: string) {
    const target = new URLSearchParams(params);
    if (cursor) target.set('after', cursor);
    else target.delete('after');
    setParams(target);
  }
  return (
    <main className="max-w-7xl mx-auto w-full px-4 md:px-6 py-8 flex-1">
      <h1 className="font-pixel text-center mb-8 text-gamehub-purple">
        GAME CATALOG
      </h1>
      <form
        key={params.toString()}
        className="mb-6 p-4 rounded-xl border border-gamehub-border space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          const target = new URLSearchParams();
          new FormData(event.currentTarget).forEach((v, k) => {
            const value = String(v).trim();
            if (value && !(k === 'sort' && value === 'RELEVANCE'))
              target.append(k, value);
          });
          setParams(target);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <label>
            Search catalog
            <input
              className={control}
              name="search"
              maxLength={120}
              defaultValue={search}
            />
          </label>
          <label>
            Sort
            <select
              aria-label="Sort"
              name="sort"
              className={control}
              defaultValue={sort}
            >
              {sorts.map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          <label>
            Currency
            <select
              className={control}
              name="currency"
              defaultValue={params.get('currency') ?? ''}
            >
              <option value="">Any currency</option>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Find filter options
            <input
              className={control}
              name="optionSearch"
              maxLength={120}
              defaultValue={optionSearch}
            />
          </label>
          {Object.entries(ranges).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                className={control}
                defaultValue={params.get(key) ?? ''}
                inputMode="decimal"
                maxLength={18}
                pattern={
                  key.endsWith('Year') ? '[0-9]{1,4}' : '[0-9]+([.][0-9]+)?'
                }
              />
            </label>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(groups).map(([kind, label]) => {
            const selected = params.getAll(kind);
            const choices = options.filter((item) => item.kind === kind);
            const missing = selected.filter(
              (id) => !choices.some((item) => item.id === id),
            );
            return (
              <details key={kind} className="min-w-0">
                <summary className="cursor-pointer">
                  {label} {selected.length > 0 && '(' + selected.length + ')'}
                </summary>
                <div className="max-h-48 overflow-auto p-1 text-sm">
                  {!choices.length && !missing.length && (
                    <p>{facets.loading ? 'Loading…' : 'No options'}</p>
                  )}
                  {[
                    ...choices,
                    ...missing.map((id) => ({ id, name: id, count: null })),
                  ].map((item) => (
                    <label key={item.id} className="block py-1 break-words">
                      <input
                        type="checkbox"
                        name={kind}
                        value={item.id}
                        defaultChecked={selected.includes(item.id)}
                      />{' '}
                      {item.name}{' '}
                      {item.count !== null && '(' + item.count + ')'}
                    </label>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
        <div className="flex gap-4 items-center flex-wrap">
          {Object.entries(flags).map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                name={key}
                value="true"
                defaultChecked={!!filter[key]}
              />{' '}
              {label}
            </label>
          ))}
          <button className="bg-gamehub-purple text-black rounded px-4 py-2 font-bold">
            Apply filters
          </button>
          <button
            type="button"
            className="underline"
            onClick={() => setParams({})}
          >
            Clear all
          </button>
        </div>
        <p className="text-sm break-words">
          Applied ·{' '}
          {[
            search,
            ...Object.entries(filter).flatMap(([key, v]) =>
              Array.isArray(v)
                ? v.map(
                    (id) =>
                      options.find((o) => o.kind === key && o.id === id)
                        ?.name ?? id,
                  )
                : key + ' ' + v,
            ),
            sort,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </form>
      {facets.error && (
        <button onClick={() => void facets.refetch()}>
          Retry filter options
        </button>
      )}
      {invalid ? (
        <p role="alert">
          {badPrice
            ? 'Choose a currency for price filters and sorting.'
            : 'Check filter values and select up to ten per group.'}
        </p>
      ) : error ? (
        <p role="alert">
          Check filters and currency or{' '}
          <button className="underline" onClick={() => void refetch()}>
            Retry catalog
          </button>
        </p>
      ) : loading ? (
        <div
          role="status"
          className="h-40 animate-pulse bg-gamehub-surface rounded p-5"
        >
          Loading catalog…
        </div>
      ) : (
        data &&
        (data.catalogPage.items.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.catalogPage.items.map((game) => (
              <ProductCard key={game.id} product={game} selling />
            ))}
          </div>
        ) : (
          <p>No games found.</p>
        ))
      )}
      <div className="flex gap-5 mt-4">
        {after && (
          <button disabled={loading} onClick={() => go()}>
            First catalog page
          </button>
        )}
        {next && (
          <button disabled={loading} onClick={() => go(next)}>
            Next catalog page
          </button>
        )}
      </div>
    </main>
  );
}
