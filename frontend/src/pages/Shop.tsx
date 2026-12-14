import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { SlidersHorizontal, X, ArrowRight, Search } from 'lucide-react';
import { CATALOG_FACETS, SELLING_CATALOG } from '../graphql/queries';
import { ProductCard } from '../components/common/ProductCard';
import { Skeleton } from '../components/common/Skeleton';
import { Button, IconButton } from '../components/common/Button';
import { Dialog } from '../components/common/Dialog';
import {
  groups,
  flags,
  ranges,
  sorts,
  currencies,
  readCatalog,
  type Facet,
} from '../services/catalogFilters';
import type { CatalogGame } from '../types';

export function Shop() {
  const [params, setParams] = useSearchParams();
  return (
    <Catalog key={params.toString()} params={params} navigate={setParams} />
  );
}

function Catalog({
  params,
  navigate,
}: {
  params: URLSearchParams;
  navigate: (next: URLSearchParams) => void;
}) {
  const [draft, setDraft] = useState(params);
  const [drawer, setDrawer] = useState(false);
  const {
    search,
    optionSearch,
    sort,
    after,
    filter,
    error: invalid,
  } = readCatalog(params);
  const facets = useQuery<{ catalogFacets: Facet[] }>(CATALOG_FACETS, {
    variables: { search, optionSearch, filter },
    skip: !!invalid,
    fetchPolicy: 'no-cache',
    notifyOnNetworkStatusChange: true,
  });
  const options = facets.data?.catalogFacets ?? [];
  const { data, error, loading, refetch } = useQuery<{
    catalogPage: { items: CatalogGame[]; nextCursor: string | null };
  }>(SELLING_CATALOG, {
    variables: { search, sort, after, filter },
    skip: !!invalid,
    fetchPolicy: 'no-cache',
    notifyOnNetworkStatusChange: true,
  });
  const page = data?.catalogPage;
  function update(key: string, value: string, multiple = false) {
    const next = new URLSearchParams(draft);
    if (multiple) {
      if (next.getAll(key).includes(value)) next.delete(key, value);
      else next.append(key, value);
    } else if (!value || (key === 'sort' && value === 'RELEVANCE'))
      next.delete(key);
    else next.set(key, value);
    setDraft(next);
  }
  const field = (key: string) => ({
    name: key,
    value: draft.get(key) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      update(key, e.target.value),
  });
  const dirty = draft.toString() !== params.toString();
  function commit(next: URLSearchParams) {
    setDrawer(false);
    setDraft(next);
    navigate(next);
    requestAnimationFrame(() =>
      document.getElementById('catalog-results')?.focus(),
    );
  }
  function apply(e: React.FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams(draft);
    next.delete('after');
    commit(next);
  }
  function go(cursor?: string) {
    const next = new URLSearchParams(params);
    if (cursor) next.set('after', cursor);
    else next.delete('after');
    commit(next);
  }
  const labels: Record<string, string> = {
    ...groups,
    ...flags,
    ...ranges,
    search: 'Search',
    optionSearch: 'Option',
    currency: 'Currency',
    sort: 'Sort',
  };
  const applied = [...params].filter(([key]) => Object.hasOwn(labels, key));
  const controls = (
    <div className="space-y-5 text-sm min-w-0">
      <div className="flex justify-between items-center">
        <h2 className="text-xl">Filters</h2>
        {drawer ? (
          <IconButton
            aria-label="Close filters"
            onClick={() => setDrawer(false)}
          >
            <X />
          </IconButton>
        ) : (
          <SlidersHorizontal size={18} className="text-accent" />
        )}
      </div>
      <label className="block">
        Find filter options
        <input
          {...field('optionSearch')}
          maxLength={120}
          className="field mt-2"
        />
      </label>
      {facets.error && (
        <div role="alert">
          Filter options unavailable.{' '}
          <Button variant="outline" onClick={() => void facets.refetch()}>
            Retry filter options
          </Button>
        </div>
      )}
      <div className="divide-y divide-[var(--border-primary)]">
        {Object.entries(groups).map(([key, label]) => {
          const selected = draft.getAll(key);
          const choices = options.filter((o) => o.kind === key);
          const missing = [...new Set(selected)].filter(
            (id) => !choices.some((o) => o.id === id),
          );
          return (
            <details key={key}>
              <summary className="py-3.5 font-semibold">
                {label}
                {selected.length > 0 && ' (' + selected.length + ')'}
              </summary>
              <div className="max-h-60 overflow-auto px-2 pb-2">
                {!choices.length && !missing.length && (
                  <p className="text-theme-muted">
                    {facets.loading
                      ? 'Loading…'
                      : facets.error
                        ? 'Unavailable'
                        : 'No options'}
                  </p>
                )}
                {[
                  ...choices,
                  ...missing.map((id) => ({ id, name: id, count: null })),
                ].map((item) => (
                  <label
                    key={item.id}
                    className="flex min-h-11 items-center gap-2 wrap-anywhere"
                  >
                    <input
                      type="checkbox"
                      className="size-4 shrink-0"
                      name={key}
                      value={item.id}
                      checked={selected.includes(item.id)}
                      onChange={() => update(key, item.id, true)}
                    />
                    <span>
                      {item.name}
                      {item.count !== null && ' (' + item.count + ')'}
                      {key === 'editionIds' && item.count !== null && (
                        <small className="block text-theme-muted">
                          {item.id}
                        </small>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </details>
          );
        })}
      </div>
      <label className="block">
        Currency
        <select className="field mt-2" {...field('currency')}>
          <option value="">Any currency</option>
          {currencies.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {Object.entries(ranges).map(([key, label]) => (
          <label key={key} className="min-w-0">
            {label}
            <input
              {...field(key)}
              inputMode={key.endsWith('Year') ? 'numeric' : 'decimal'}
              className="field mt-1 min-w-0"
            />
          </label>
        ))}
      </div>
      <div>
        {Object.entries(flags).map(([key, label]) => (
          <label className="flex gap-3 items-center min-h-11" key={key}>
            <input
              type="checkbox"
              checked={draft.get(key) === 'true'}
              className="size-4"
              onChange={(e) => update(key, e.target.checked ? 'true' : '')}
            />
            {label}
          </label>
        ))}
      </div>
    </div>
  );
  const actions = (
    <div className="grid gap-2 pt-3">
      {dirty && (
        <p role="status" className="text-sm text-theme-secondary">
          Changes not applied
        </p>
      )}
      <Button type="submit">Apply filters</Button>
      <Button variant="ghost" onClick={() => commit(new URLSearchParams())}>
        Clear all
      </Button>
    </div>
  );
  return (
    <div className="frame py-8 lg:py-12">
      <h1 className="mb-6">Game catalog</h1>
      <form
        onSubmit={apply}
        className="grid gap-4 sm:grid-cols-[1fr_auto_auto] items-end mb-6"
      >
        <label className="min-w-0 text-sm font-medium">
          Search catalog
          <span className="relative block mt-2">
            <Search
              aria-hidden
              className="absolute top-3 left-4 text-theme-muted"
              size={19}
            />
            <input
              {...field('search')}
              placeholder="Search game titles"
              maxLength={120}
              className="field pl-12"
            />
          </span>
        </label>
        <label className="text-sm font-medium">
          Sort
          <select
            aria-label="Sort"
            className="field mt-2"
            {...field('sort')}
            value={draft.get('sort') || sorts[0]}
          >
            {sorts.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0) + s.slice(1).toLowerCase().replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">
            Apply
          </Button>
          <Button
            variant="outline"
            aria-haspopup="dialog"
            onClick={() => setDrawer(true)}
            className="lg:hidden flex-1"
            leading={<SlidersHorizontal size={16} />}
          >
            Filters
          </Button>
        </div>
      </form>
      {drawer && (
        <Dialog
          title="Catalog filters"
          side="right"
          onClose={() => setDrawer(false)}
        >
          <form onSubmit={apply} className="min-h-0 h-full flex flex-col">
            <div className="overflow-auto p-5 flex-1">{controls}</div>
            <div className="px-5 pb-3 bg-theme-card">{actions}</div>
          </form>
        </Dialog>
      )}
      <div className="grid lg:grid-cols-[17rem_minmax(0,1fr)] gap-7 items-start">
        <aside className="hidden lg:block rounded-panel bg-theme-card p-5">
          {!drawer && (
            <form onSubmit={apply}>
              {controls}
              {actions}
            </form>
          )}
        </aside>
        <section
          id="catalog-results"
          tabIndex={-1}
          aria-label="Catalog results"
          className="min-w-0 space-y-5"
        >
          <div className="flex flex-wrap gap-2 items-center text-sm">
            <h2 className="sr-only">Catalog results</h2>
            <strong>Applied</strong>
            {!applied.length && (
              <span className="text-theme-muted">All games</span>
            )}
            {applied.map(([key, v], i) => (
              <span
                className="bg-theme-card rounded-control px-3 py-2 wrap-anywhere"
                key={i}
              >
                {labels[key]} ·{' '}
                {options.find((o) => o.kind === key && o.id === v)?.name ?? v}
              </span>
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => commit(new URLSearchParams())}
            >
              Clear all
            </Button>
          </div>
          {dirty && (
            <p role="status" className="lg:hidden text-sm">
              Changes not applied
            </p>
          )}
          {invalid ? (
            <p role="alert" className="text-gamehub-danger">
              {invalid}
            </p>
          ) : error ? (
            <div role="alert">
              {after
                ? 'Unable to load this cursor. Return to the first page or retry.'
                : 'Catalog unavailable.'}{' '}
              <Button variant="outline" onClick={() => void refetch()}>
                Retry catalog
              </Button>
            </div>
          ) : loading ? (
            <Skeleton label="Loading catalog…" />
          ) : page?.items.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {page.items.map((game) => (
                <ProductCard key={game.id} product={game} />
              ))}
            </div>
          ) : (
            <div className="rounded-panel bg-theme-card p-8">
              <h2 role="status" className="text-xl">
                No games found.
              </h2>
              <p className="mt-2 text-theme-secondary">
                Try fewer filters or another title.
              </p>
            </div>
          )}
          <nav
            aria-label="Catalog pages"
            className="flex flex-wrap gap-3 items-center pt-3"
          >
            {after && (
              <Button variant="outline" disabled={loading} onClick={() => go()}>
                First catalog page
              </Button>
            )}
            {!loading &&
              !error &&
              !invalid &&
              page &&
              (page.nextCursor ? (
                <Button
                  trailing={<ArrowRight size={16} />}
                  disabled={dirty}
                  onClick={() => go(page.nextCursor!)}
                >
                  Next catalog page
                </Button>
              ) : (
                <span className="text-sm text-theme-muted">
                  End of catalog results
                </span>
              ))}
          </nav>
        </section>
      </div>
    </div>
  );
}
