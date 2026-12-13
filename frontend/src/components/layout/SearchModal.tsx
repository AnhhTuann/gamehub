import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useQuery } from '@apollo/client';
import { CATALOG_SUGGESTIONS } from '../../graphql/queries';
import { Link, useNavigate } from 'react-router-dom';

type Suggestion = {
  id: string;
  title: string;
  image?: string;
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
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const search = term.trim();
  useEffect(() => {
    const element = dialog.current!;
    const previous = document.activeElement;
    element.showModal();
    input.current?.focus();
    return () => {
      element.close();
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const ready = search.length >= 2 && search === query;
  const { data, loading, error } = useQuery<{
    catalogSuggestions: Suggestion[];
  }>(CATALOG_SUGGESTIONS, {
    variables: { search: query },
    skip: !ready,
    fetchPolicy: 'no-cache',
  });
  const games =
    ready && !loading && !error ? (data?.catalogSuggestions ?? []) : [];
  return (
    <dialog
      ref={dialog}
      aria-label="Game search"
      onCancel={onClose}
      className="m-auto w-full max-w-xl rounded-xl bg-gamehub-surface text-gamehub-text backdrop:bg-black/70 p-5"
    >
      <div className="flex items-center gap-3">
        <Search aria-hidden />
        <input
          ref={input}
          aria-label="Search titles"
          placeholder="Search titles"
          maxLength={120}
          className="flex-1 min-w-0 border-b p-2 bg-transparent"
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            setActive(-1);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              navigate(
                games[active]
                  ? '/product/' + encodeURIComponent(games[active].id)
                  : '/shop?' + new URLSearchParams({ search }),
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
        <button aria-label="Close search" onClick={onClose}>
          <X />
        </button>
      </div>
      <p className="my-3 text-sm" role="status">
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
      {games.map((game, i) => (
        <Link
          key={game.id}
          id={'suggestion-' + i}
          onClick={onClose}
          to={'/product/' + encodeURIComponent(game.id)}
          className={
            'flex items-center gap-4 p-3 rounded-lg hover:bg-white/10 ' +
            (active === i ? 'ring-2 ring-gamehub-purple' : '')
          }
        >
          <img
            src={game.image || '/logo.png'}
            alt=""
            className="w-12 h-12 object-cover"
          />
          <span>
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
    </dialog>
  );
}
