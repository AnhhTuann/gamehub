import React from 'react';
import { motion } from 'motion/react';
import { Star, X, Gamepad2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Game } from '../../types';

interface ProductCardProps {
  product: Game;
  onRemove?: (id: string) => void;
  selling?: boolean;
  imageAspect?: 'video' | 'steam';
}

const PixelRating = ({ rating }: { rating: number }) => {
  const fullStars = Math.floor(rating);
  const hasHalf = rating - fullStars >= 0.5;
  return (
    <div className="flex items-center gap-0.5">
      {[...Array(5)].map((_, i) => (
        <Star
          key={i}
          className={`w-3.5 h-3.5 ${
            i < fullStars
              ? 'text-yellow-400 fill-yellow-400'
              : i === fullStars && hasHalf
              ? 'text-yellow-400 fill-yellow-400 opacity-50'
              : 'text-gamehub-muted opacity-40'
          }`}
        />
      ))}
      <span className="text-xs font-bold text-gamehub-text ml-1.5">{rating.toFixed(1)}</span>
    </div>
  );
};

export const ProductCard: React.FC<ProductCardProps> = ({ product, onRemove, selling = false, imageAspect = 'video' }) => {

  const path = `/product/${product.rawgId === 0 ? 'external-' : ''}${encodeURIComponent(product.id)}` + (product.matchedSkuId ? `?sku=${encodeURIComponent(product.matchedSkuId)}` : '');
  const aspectClass = imageAspect === 'steam' ? 'aspect-[460/215]' : 'aspect-video';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.3 }}
      className="group flex flex-col w-full h-full bg-gamehub-surface border border-gamehub-border/50 rounded-lg overflow-hidden transition-all duration-300 ease-in-out shadow-md hover:-translate-y-1 hover:shadow-2xl hover:border-gamehub-purple/50"
    >
      {/* Image */}
      <Link to={path} state={{ productTitle: product.title, productData: product }} className={`relative ${aspectClass} w-full overflow-hidden block bg-gamehub-bg`}>
        {product.image ? (
          <img
            src={product.image}
            alt={product.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gamehub-surface border-b border-gamehub-border">
            <Gamepad2 aria-hidden className="size-10 text-accent mb-2"/>
            <span className="text-xs text-gamehub-muted tracking-widest font-bold">Cover unavailable</span>
          </div>
        )}
        {/* Subtle scanline overlay */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(0,0,0,0.04)_2px,rgba(0,0,0,0.04)_4px)] pointer-events-none opacity-60" />
        
        {/* Rating badge */}
        {product.rating > 0 && (
          <div className="absolute top-2 left-2 z-10 bg-gamehub-surface/90 backdrop-blur-sm border border-gamehub-purple px-2.5 py-1 rounded-md">
            <span className="text-xs font-bold text-gamehub-purple">★ {product.rating.toFixed(1)}</span>
          </div>
        )}

        {/* Remove Button (Optional) */}
        {onRemove && (
          <button 
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRemove(product.id); }}
            className="absolute top-2 right-2 z-20 bg-gamehub-surface/90 backdrop-blur-sm border border-gamehub-border text-gamehub-muted p-1.5 rounded-md hover:text-gamehub-purple hover:border-gamehub-purple transition-all"
            title="Remove from Wishlist"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </Link>

      {/* Content */}
      <div className="flex flex-col flex-grow justify-between p-5">
        <div className="flex flex-col gap-2">
          {/* Genre tag */}
          <span className="text-[11px] font-semibold text-gamehub-purple tracking-wider uppercase">
            {product.genre?.name || 'UNRATED'}
          </span>

          {/* Title - Sans-serif */}
          <Link to={path} state={{ productTitle: product.title, productData: product }}>
            <h3 className="text-sm font-bold leading-snug text-gamehub-text group-hover:text-gamehub-purple transition-colors wrap-anywhere">
              {product.title || 'Unknown Title'}
            </h3>
          </Link>

          {product.coverAttribution && <small>Cover credit · {product.coverAttribution}</small>}
          {product.metadataAttribution && <a href="https://rawg.io/" className="text-xs underline">Metadata from RAWG</a>}
          {/* Rating */}
          {product.rating > 0 ? (
            <PixelRating rating={product.rating} />
          ) : (
            <span className="text-xs font-medium text-gamehub-muted">Unrated</span>
          )}
        </div>

        {/* Price + Cart */}
        <div className="flex items-center justify-between mt-auto pt-4 mt-4 border-t border-gamehub-purple/30">
          {selling ? <Link to={path} className="text-xs underline" aria-label={`View editions for ${product.title}`}>View editions</Link>
            : (product.rawgId ?? 0) > 0 ? <Link to={path} className="text-xs underline">Check availability</Link>
            : <span className="text-xs text-gamehub-muted">External listing</span>}
        </div>
      </div>
    </motion.div>
  );
};
