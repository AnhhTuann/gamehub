import type { Money } from './services/money';

export interface Game {
  matchedSkuId?: string | null;
  id: string; // Internal DB ID or generated
  rawgId: number | null; // RAWG API ID
  title: string;
  description?: string;
  image?: string;
  price: number;
  priceMoney?: Money;
  variants?: ProductSKU[];
  coverAttribution?: string | null;
  metadataAttribution?: string | null;
  media?: { url: string; attribution: string | null }[];
  catalogPlatforms?: { name: string }[];
  catalogDevelopers?: { name: string }[];
  catalogPublishers?: { name: string }[];
  rating: number;
  released?: string;
  createdAt?: string;
  genre?: {
    name: string;
    slug: string;
  };
  stockQuantity?: number;
  originalPrice?: number; // Used for UI only
  badge?: string; // Used for UI only
  screenshots?: string[];
  developers?: string[];
  publishers?: string[];
  platforms?: string[];
  genres?: { name: string; slug: string }[];
  tags?: { name: string; slug: string; language?: string }[];
}

export interface CartItem {
  id: string;
  title: string;
  price: number;
  image?: string;
  category?: string;
  quantity: number;
  game?: Game;
}

export type Product = Game;



export interface SKUIdentity {
  id: string;
  code: string;
  edition: { name: string | null };
  platform: { name: string } | null;
  store: { name: string } | null;
}

export interface ProductSKU extends SKUIdentity {
  price: { money: Money };
  availability: { inStock: boolean };
  regionCode: string | null;
  activation: string | null;
  checkoutIssue: string | null;
}
