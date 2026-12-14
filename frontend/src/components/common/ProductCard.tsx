import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import type { CatalogGame } from '../../types';
import { Artwork } from './Artwork';

export function productPath(id: string, sku?: string | null) {
  return (
    '/product/' +
    encodeURIComponent(id) +
    (sku ? '?' + new URLSearchParams({ sku }) : '')
  );
}
export function ProductCard({ product }: { product: CatalogGame }) {
  const {
    title,
    genre,
    metadataAttribution,
    coverAttribution,
    publicCover,
    matchedSkuId,
    id,
  } = product;
  const genres =
    product.genres?.map((item) => item.name).join(' · ') || genre?.name;
  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ duration: 0.14 }}
      className="min-w-0 flex"
    >
      <Link
        to={productPath(id, matchedSkuId)}
        aria-label={'View details for ' + title}
        className="group flex flex-col flex-1 min-w-0 rounded-panel overflow-hidden bg-theme-card wrap-anywhere"
      >
        <div className="aspect-video">
          <Artwork identity={id} title={title} url={publicCover} />
        </div>
        <div className="flex flex-col flex-1 p-5 gap-2">
          {genres && (
            <span className="text-xs font-semibold text-accent">{genres}</span>
          )}
          <h3 className="text-lg leading-snug">{title}</h3>
          {metadataAttribution && (
            <p className="text-sm text-theme-secondary">
              Metadata from {metadataAttribution}
              {product.rating > 0 &&
                ` · ${metadataAttribution} rating ${product.rating}/5`}
            </p>
          )}
          {publicCover && coverAttribution && (
            <small className="text-theme-muted">
              Cover credit · {coverAttribution}
            </small>
          )}
          <span className="flex items-center gap-2 font-semibold text-sm text-accent mt-auto pt-4 group-hover:underline">
            View details <ArrowUpRight size={16} />
          </span>
        </div>
      </Link>
    </motion.article>
  );
}
