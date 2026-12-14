import { Dialog } from '../common/Dialog';
import { useEffect, useState } from 'react';
import { Search, X, Gamepad2 } from 'lucide-react';
import { useQuery } from '@apollo/client';
import { CATALOG_SUGGESTIONS } from '../../graphql/queries';
import { Link, useNavigate, useLocation } from 'react-router-dom';

type Suggestion = {
  id: string;
  title: string;
  publicCover?: string;
  coverAttribution?: string | null;
  metadataAttribution?: string;
};

export function SearchModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  return isOpen ? <SearchDialog onClose={onClose} /> : null;
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const target = new URLSearchParams(
    location.pathname === '/shop' ? location.search : '',
  );
  target.delete('after');
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const search = term.trim();
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  if (search) target.set('search', search);
  else target.delete('search');
  const ready = search.length >= 2 && search === query;
  const { data, loading, error } = useQuery<{
    catalogSuggestions: Suggestion[];
  }>(CATALOG_SUGGESTIONS, {
    variables: { search: query },
    skip: !ready,
    fetchPolicy: 'no-cache',
  });
  const games =
    ready && !loading && !error
      ? (data?.catalogSuggestions ?? []).slice(0, 6)
      : [];
  return (
    <Dialog title="Game search" onClose={onClose}>
      <h2 className="mb-5 text-xl">Search games</h2>
      <div className="flex items-center gap-2">
        <Search aria-hidden />
        <input
          aria-label="Search titles"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={games.length > 0}
          aria-controls="game-suggestions"
          aria-describedby="suggestion-status"
          aria-activedescendant={
            games[active] ? 'suggestion-' + active : undefined
          }
          placeholder="Enter a game title"
          maxLength={120}
          className="field flex-1 min-w-0"
          value={term}
          onChange={(e) => {
            if (e.target.value.trim() !== search) setQuery('');
            setTerm(e.target.value);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              if (search.length < 2) return;
              navigate(
                games[active]
                  ? '/product/' + encodeURIComponent(games[active].id)
                  : '/shop?' + target,
              );
              onClose();
            } else if (
              games.length &&
              ['ArrowUp', 'ArrowDown'].includes(e.key)
            ) {
              e.preventDefault();
              const next =
                e.key === 'ArrowDown'
                  ? (active + 1) % games.length
                  : active <= 0
                    ? games.length - 1
                    : active - 1;
              setActive(next);
              document
                .getElementById('suggestion-' + next)
                ?.scrollIntoView({ block: 'nearest' });
            }
          }}
        />
        <button
          className="size-11 grid place-items-center"
          aria-label="Close search"
          onClick={onClose}
        >
          <X />
        </button>
      </div>
      <p
        id="suggestion-status"
        className="my-4 text-sm text-theme-secondary"
        role="status"
      >
        {search.length < 2
          ? 'Type at least two characters'
          : !ready || loading
            ? 'Searching…'
            : error
              ? 'Search unavailable'
              : !games.length
                ? 'No games found.'
                : (games[active]?.title ??
                  'Use arrow keys and Enter to open a game.')}
      </p>
      <div
        id="game-suggestions"
        role="listbox"
        aria-label="Suggestions"
        hidden={!games.length}
      >
        {games.map((game, i) => (
          <Link
            role="option"
            aria-selected={active === i}
            tabIndex={-1}
            key={game.id}
            id={'suggestion-' + i}
            onClick={onClose}
            to={'/product/' + encodeURIComponent(game.id)}
            className={
              'flex items-center gap-4 p-3 rounded-lg hover:bg-[var(--bg-secondary)] ' +
              (active === i
                ? 'bg-theme-secondary ring-2 ring-gamehub-purple'
                : '')
            }
          >
            {game.publicCover?.startsWith('https://') ? (
              <img
                src={game.publicCover}
                loading="lazy"
                alt=""
                className="size-12 shrink-0 object-contain"
              />
            ) : (
              <Gamepad2 className="text-accent shrink-0" aria-hidden />
            )}
            <span className="min-w-0 wrap-anywhere">
              {game.title}
              {game.coverAttribution && (
                <small className="block">
                  Cover credit · {game.coverAttribution}
                </small>
              )}
              {game.metadataAttribution && (
                <small className="block">
                  Metadata from {game.metadataAttribution}
                </small>
              )}
            </span>
          </Link>
        ))}
      </div>
      {search.length >= 2 && (
        <Link
          className="action mt-4 text-accent min-h-11"
          to={'/shop?' + target}
          onClick={onClose}
        >
          Search full catalog
        </Link>
      )}
    </Dialog>
  );
}
