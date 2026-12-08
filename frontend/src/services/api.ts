import { client } from '../apollo';
import { SELLING_CATALOG } from '../graphql/queries';
import type { Game } from '../types';

export async function getCatalog() {
  const { data } = await client.query<{ catalogPage: { items: Game[] } }>({
    query: SELLING_CATALOG,
  });
  return data.catalogPage.items;
}

export const getFeaturedGames = () => getCatalog().then(items => items.slice(0, 6));
export const getNewReleasesNews = () => getCatalog().then(items =>
  items.filter(game => game.released)
    .sort((left, right) => (right.released ?? '').localeCompare(left.released ?? '')),
);
