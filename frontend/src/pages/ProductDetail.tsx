import { useQuery } from '@apollo/client';
import { SELLING_PRODUCT, SELLING_PRODUCT_BY_RAWG } from '../graphql/queries';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ChevronRight, Star } from 'lucide-react';
import { Game } from '../types';
import { PurchaseButton } from '../components/common/PurchaseButton';

/* ===== Pixel Star Rating ===== */
const PixelRating = ({ rating }: { rating: number }) => {
  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.5;
  return (
    <div className="flex items-center gap-1">
      {[...Array(5)].map((_, i) => (
        <Star
          key={i}
          className={`w-4 h-4 ${
            i < fullStars
              ? 'text-[var(--neon-yellow)] fill-[var(--neon-yellow)]'
              : i === fullStars && hasHalf
              ? 'text-[var(--neon-yellow)] fill-[var(--neon-yellow)] opacity-50'
              : 'text-[var(--text-muted)] opacity-30'
          }`}
        />
      ))}
      <span className="text-sm font-semibold text-[var(--neon-yellow)] ml-2">{rating.toFixed(1)} STARS</span>
    </div>
  );
};

/* ===== Metadata Row ===== */
const MetaRow = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="flex items-center gap-3 py-2.5">
    <span className="text-[var(--accent)] shrink-0">{icon}</span>
    <span className="text-sm text-[var(--text-muted)] w-28 shrink-0 font-medium tracking-wide">{label}</span>
    <span className="text-sm font-semibold" style={{ color: '#f8f8f2' }}>{value}</span>
  </div>
);

/* ===== Tabs Component ===== */
const TABS = ['Description', 'System Requirements', 'Reviews'] as const;
type TabType = typeof TABS[number];

const TabContent = ({ tab, game }: { tab: TabType; game: Game }) => {
  if (tab === 'Description') {
    return (
      <div className="text-sm text-[var(--text-secondary)] leading-relaxed space-y-4">
        <p>{game.description || 'No description available.'}</p>
      </div>
    );
  }
  if (tab === 'System Requirements') {
    const specItem = (label: string, value: string) => (
      <li key={label} className="flex items-start gap-2 py-1.5 border-b border-[rgba(189,147,249,0.08)] last:border-0">
        <span className="text-[var(--text-muted)] w-20 shrink-0 text-xs font-semibold uppercase tracking-wide mt-0.5">{label}</span>
        <span className="text-sm" style={{ color: '#f8f8f2' }}>{value}</span>
      </li>
    );
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Minimum specs card */}
        <div className="rounded-lg border p-6" style={{ background: 'rgba(68,71,90,0.40)', borderColor: 'rgba(189,147,249,0.30)' }}>
          <div className="flex items-center gap-2 mb-5">
            <div className="w-2 h-2 rounded-full bg-[var(--neon-orange)]" />
            <h4 className="font-pixel text-[9px] text-[var(--accent)] tracking-wider">MINIMUM</h4>
          </div>
          <ul className="space-y-0">
            {specItem('OS', 'Windows 10 64-bit')}
            {specItem('CPU', 'Core i5-8400 / Ryzen 5 2600')}
            {specItem('RAM', '12 GB')}
            {specItem('GPU', 'GTX 1080 / RX 5700 XT')}
            {specItem('Storage', '50 GB SSD')}
          </ul>
        </div>
        {/* Recommended specs card */}
        <div className="rounded-lg border p-6" style={{ background: 'rgba(68,71,90,0.40)', borderColor: 'rgba(80,250,123,0.30)' }}>
          <div className="flex items-center gap-2 mb-5">
            <div className="w-2 h-2 rounded-full bg-[var(--neon-green)]" />
            <h4 className="font-pixel text-[9px] text-[var(--neon-green)] tracking-wider">RECOMMENDED</h4>
          </div>
          <ul className="space-y-0">
            {specItem('OS', 'Windows 10/11 64-bit')}
            {specItem('CPU', 'Core i7-10700K / Ryzen 7 3700X')}
            {specItem('RAM', '16 GB')}
            {specItem('GPU', 'RTX 3070 / RX 6800 XT')}
            {specItem('Storage', '50 GB NVMe SSD')}
          </ul>
        </div>
      </div>
    );
  }
  // Reviews
  return (
    <div className="space-y-6">
      {[
        { user: 'PixelMaster88', rating: 5, text: 'Absolutely incredible remake. The atmosphere is unmatched.' },
        { user: 'RetroGamer_X', rating: 4, text: 'Faithful to the original with stunning modern graphics. Minor performance issues on launch.' },
        { user: 'HorrorFan2024', rating: 5, text: 'A masterclass in psychological horror. Every moment is perfectly crafted.' },
      ].map((review, i) => (
        <div key={i} className="bg-[var(--bg-tertiary)] border border-[var(--border-primary)] rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-[var(--neon-pink)]">{review.user}</span>
            <div className="flex gap-0.5">
              {[...Array(5)].map((_, j) => (
                <Star key={j} className={`w-3 h-3 ${j < review.rating ? 'text-[var(--neon-yellow)] fill-[var(--neon-yellow)]' : 'text-[var(--text-muted)]'}`} />
              ))}
            </div>
          </div>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{review.text}</p>
        </div>
      ))}
    </div>
  );
};

function SKUSelection({ listing }: { listing: Game }) {
  const choices = listing.variants ?? [];
  const [params] = useSearchParams();
  const [selection, setSelection] = useState('');
  const selected = choices.find((sku) => sku.id === (selection || params.get('sku')) && (selection || !sku.checkoutIssue))
    ?? (!params.has('sku') && choices.length === 1 && !choices[0].checkoutIssue ? choices[0] : undefined);

  if (!choices.length) return <span>Not available for purchase</span>;
  return (
    <div className="space-y-3">
      <label className="block">
        Edition, platform and store
        <select
          className="mt-1 block w-full rounded bg-gamehub-surface p-2 text-gamehub-text"
          value={selected?.id ?? ''}
          onChange={(event) => setSelection(event.target.value)}
        >
          <option value="" disabled>Select a variant</option>
          {choices.map((sku) => (
            <option key={sku.id} value={sku.id}>
              {sku.edition.name ?? 'Edition unverified'} · {sku.platform?.name ?? 'Platform unverified'} · {sku.store?.name ?? 'Store unverified'}
            </option>
          ))}
        </select>
      </label>
      {!selected && choices.length === 1 && choices[0].checkoutIssue && <PurchaseButton listing={choices[0]} className="" />}
      {selected && <>
        <p>Region {selected.regionCode ?? 'unverified'}</p>
        {selected.activation && <p>{selected.activation}</p>}
        <PurchaseButton listing={selected} className="w-full py-3.5 px-4 text-sm font-bold uppercase bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] rounded-md disabled:opacity-50" />
      </>}
    </div>
  );
}

/* ===== Main ProductDetail Page ===== */
export const ProductDetail = () => {
  const { id } = useParams<{ id: string }>();
  const isCatalogId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id ?? '');
  const rawgRouteId = id && /^[1-9][0-9]*$/.test(id) ? Number(id) : undefined;
  const catalog = useQuery<{ game: Game | null }>(SELLING_PRODUCT, { variables: { id }, skip: !isCatalogId });
  const external = useQuery<{ gameByRawgId: Game | null }>(SELLING_PRODUCT_BY_RAWG, {
    variables: { id: rawgRouteId },
    skip: isCatalogId || !rawgRouteId || rawgRouteId > 2147483647,
  });
  const listing = isCatalogId ? catalog.data?.game : external.data?.gameByRawgId;
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [activeTab, setActiveTab] = useState<TabType>('Description');

  useEffect(() => {
    window.scrollTo(0, 0);
    setSelectedImage('');
  }, [id]);

  const game = listing;
  if (isCatalogId ? catalog.loading : external.loading) {
    return (
      <div className="max-w-7xl mx-auto w-full px-4 md:px-6 py-12 flex-1">
        <div className="border-2 border-[var(--accent)] rounded-lg p-8 md:p-12" style={{ boxShadow: '0 0 30px var(--accent-glow)' }}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            {/* Left skeleton */}
            <div className="space-y-4">
              <div className="aspect-[4/3] bg-[var(--bg-tertiary)] rounded-lg animate-pulse" />
              <div className="grid grid-cols-5 gap-2">
                {[...Array(5)].map((_, i) => <div key={i} className="aspect-video bg-[var(--bg-tertiary)] rounded animate-pulse" />)}
              </div>
            </div>
            {/* Right skeleton */}
            <div className="space-y-6">
              <div className="h-5 bg-[var(--bg-tertiary)] w-1/4 rounded animate-pulse" />
              <div className="h-10 bg-[var(--bg-tertiary)] w-3/4 rounded animate-pulse" />
              <div className="h-20 bg-[var(--bg-tertiary)] w-full rounded animate-pulse" />
              <div className="h-8 bg-[var(--bg-tertiary)] w-1/3 rounded animate-pulse" />
              <div className="h-14 bg-[var(--bg-tertiary)] w-full rounded animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!game) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 py-20">
        <span className="text-6xl">🎮</span>
        <p className="font-pixel text-xs text-[var(--text-muted)] tracking-wider">{(catalog.error || external.error) ? 'CATALOG UNAVAILABLE' : 'GAME NOT FOUND'}</p>
        <Link to="/shop" className="text-sm font-medium text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors">
          → Back to Catalog
        </Link>
      </div>
    );
  }

  const allImages = [...new Set([game.image, ...(game.media ?? []).map(({ url }) => url)].filter(Boolean) as string[])];

  return (
    <div className="max-w-7xl mx-auto w-full px-4 md:px-6 py-8 flex-1">
      {/* Breadcrumb */}
      <div className="text-sm text-[var(--text-muted)] mb-6 flex items-center gap-2">
        <Link to="/" className="hover:text-[var(--accent)] transition-colors">Home</Link>
        <ChevronRight className="w-3 h-3" />
        <Link to="/shop" className="hover:text-[var(--accent)] transition-colors">Catalog</Link>
        <ChevronRight className="w-3 h-3" />
        <span className="text-[var(--text-secondary)]">{game.title}</span>
      </div>

      {/* ===== Main Layout Container ===== */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.5fr] gap-8 items-start">
          
          {/* ===== LEFT COLUMN — Media ===== */}
          <div className="flex flex-col gap-4 sticky top-24">
            {/* Main Image */}
            <div
              className="relative w-full rounded-xl overflow-hidden border-2 border-[var(--accent)] flex items-center justify-center p-6 shadow-[0_0_20px_var(--accent-glow)]"
              style={{ background: '#1c1c24', aspectRatio: '3/4' }}
            >
              <img
                src={allImages.includes(selectedImage) ? selectedImage : (allImages[0] ?? '/logo.png')}
                alt={game.title}
                className="max-w-full max-h-full object-contain drop-shadow-[0_15px_35px_rgba(0,0,0,0.8)]"
              />
              {/* Subtle scanline overlay */}
              <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(0,0,0,0.025)_2px,rgba(0,0,0,0.025)_4px)] pointer-events-none" />
            </div>

            {/* Thumbnail Gallery */}
            <div className="grid grid-cols-5 gap-2">
              {allImages.slice(0, 5).map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(img)}
                  className={`aspect-video rounded overflow-hidden border-2 transition-all duration-200 ${
                    selectedImage === img
                      ? 'border-[var(--accent)] shadow-[0_0_10px_var(--accent-glow)]'
                      : 'border-[var(--border-primary)] hover:border-[var(--accent)] opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`Screenshot ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
              {/* Fill empty slots with placeholder */}
              {allImages.length < 5 && [...Array(5 - allImages.length)].map((_, i) => (
                <div key={`placeholder-${i}`} className="aspect-video rounded border-2 border-[var(--border-primary)] flex items-center justify-center" style={{ background: 'linear-gradient(to bottom right, var(--card-fallback-from), var(--card-fallback-to))' }}>
                  <span className="text-lg opacity-30">🎮</span>
                </div>
              ))}
            </div>
          </div>

          {/* ===== RIGHT COLUMN — Product Info ===== */}
          <div className="flex flex-col py-4">
            {/* Title — Pixel font, purple-pink glow */}
            <h1 className="font-pixel text-3xl md:text-4xl leading-tight mb-4 tracking-wider">
              <span className="text-transparent bg-clip-text" style={{ backgroundImage: 'linear-gradient(to right, var(--logo-from), var(--logo-to))' }}>
                {game.title.toUpperCase()}
              </span>
            </h1>

            {/* Description — Sans-serif */}
            <p className="text-base text-[var(--text-secondary)] leading-relaxed mb-6">
              {game.description
                ? game.description.substring(0, 300) + (game.description.length > 300 ? '...' : '')
                : 'Experience this incredible game. A masterpiece of the genre, crafted with modern technology and a captivating atmosphere.'}
            </p>

            <hr className="border-[var(--border-primary)] mb-8" />

            {/* Meta & Price / Buttons Row */}
            <div className="flex flex-col md:flex-row justify-between items-start gap-8 mb-8">
              
              {/* Left Side: Metadata & Rating */}
              <div className="flex flex-col gap-2">
                <div className="text-sm">
                  <span className="text-[var(--text-muted)] w-24 inline-block">Category:</span>
                  <span className="font-semibold text-[#f8f8f2]">{game.genres?.map(({ name }) => name).join(', ') || game.genre?.name || 'Unknown'}</span>
                </div>
                <div className="text-sm">
                  <span className="text-[var(--text-muted)] w-24 inline-block">Platform:</span>
                  <span className="font-semibold text-[#f8f8f2]">{game.catalogPlatforms?.map(({ name }) => name).join(', ') || 'Unknown'}</span>
                </div>
                <div className="text-sm">
                  <span className="text-[var(--text-muted)] w-24 inline-block">Developer:</span>
                  <span className="font-semibold text-[#f8f8f2]">{game.catalogDevelopers?.map(({ name }) => name).join(', ') || 'Unknown'}</span>
                </div>
                <div className="text-sm">
                  <span className="text-[var(--text-muted)] w-24 inline-block">Release Date:</span>
                  <span className="font-semibold text-[#f8f8f2]">{game.released ? new Date(game.released).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }).toUpperCase() : 'TBA'}</span>
                </div>
                
                <div>Publisher {game.catalogPublishers?.map(({ name }) => name).join(', ') || 'Unknown'}</div>
                {game.metadataAttribution && <a href="https://rawg.io/" className="underline">Metadata from RAWG</a>}
                {game.media?.some(({ attribution }) => attribution) && (
                  <p>Media credits {Array.from(new Set(game.media.map(({ attribution }) => attribution).filter(Boolean))).join(', ')}</p>
                )}
                {/* Rating */}
                <div className="mt-4">
                  <PixelRating rating={game.rating} />
                </div>
              </div>

              {/* Right Side: Price & CTA Buttons */}
              <div className="flex flex-col items-end gap-4 min-w-[220px]">
                {listing ? <SKUSelection key={listing.id} listing={listing} /> : <span>{external.loading ? 'Checking availability…' : external.error ? 'Catalog unavailable' : 'Not available for purchase'}</span>}

                <p className="text-xs text-gamehub-muted">Wishlist is currently unavailable.</p>
              </div>
            </div>

            {/* ===== Tabs Section ===== */}
            <div className="mt-4">
              {/* Tab headers */}
              <div className="flex border-b border-[var(--border-primary)] mb-6 gap-6">
                {TABS.map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`pb-3 text-sm font-medium tracking-wide transition-all duration-200 border-b-2 ${
                      activeTab === tab
                        ? 'text-[var(--accent)] border-[var(--accent)]'
                        : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {/* Tab content */}
              <div className="border border-[var(--border-primary)] rounded-lg p-6 bg-transparent" style={{ borderColor: 'rgba(189,147,249,0.3)' }}>
                <TabContent tab={activeTab} game={game} />
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};


