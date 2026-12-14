import React, { useState, useEffect } from 'react';
import { Rss } from 'lucide-react';
import { getNewReleasesNews } from '../services/api';
import { Game } from '../types';
import { ProductCard } from '../components/common/ProductCard';

export const News = () => {
  const [games, setGames] = useState<Game[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchNews = async () => {
      try {
        setIsLoading(true);
        const data = await getNewReleasesNews();
        setGames(data);
      } catch {
        setError('Failed to fetch new releases. Please try again later.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchNews();
  }, []);

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-gamehub-bg text-gamehub-text p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Page Header */}
        <div className="mb-10 text-center flex flex-col items-center">
          <h1 className="text-title text-gamehub-purple mb-4 drop-shadow-lg uppercase flex items-center gap-4">
            <Rss className="w-8 h-8 md:w-10 md:h-10 text-gamehub-purple" />
            LATEST TRANSMISSIONS
          </h1>
          <p className="text-gamehub-muted text-sm md:text-base max-w-2xl font-medium tracking-wider mb-2">
            Fresh off the servers. Secure your copy of the newest titles.
          </p>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <span className="sr-only" role="status">Loading news…</span><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-gamehub-purple"></div>
          </div>
        ) : error ? (
          <div role="alert" className="text-center text-gamehub-danger bg-gamehub-surface p-6 rounded-lg shadow-lg border border-gamehub-danger">
            <p className="text-lg font-bold">{error}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            {games.map((game) => (
              <div key={game.id} className="flex flex-col relative group h-full">
                <div className="relative flex-1">
                  <ProductCard product={game} />
                  {/* New Release Badge */}
                  <div className="absolute top-2 right-2 z-30 bg-orange-400 text-white text-xs font-bold px-2 py-1 rounded-md shadow-sm pointer-events-none">
                    NEW RELEASE
                  </div>
                </div>
                <div className="text-center text-gamehub-muted text-xs mt-3 font-medium tracking-wide">
                  Released: {formatDate(game.released)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
