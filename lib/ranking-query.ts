import {getBrand} from '@/lib/brands';

// What a visitor asked the rankings for, and its address. Safe for client components.

/** With none chosen the list has every shop but antique stores, because its title says thrift stores. */
export const SHOP_TYPES = ['thrift', 'consignment', 'vintage', 'antiques', 'all'] as const;
export const RANKED_BY = ['score', 'reviews', 'range', 'staff', 'area'] as const;
export const LEAST_RATINGS = [5, 25, 100, 500] as const;
/** With fewer ratings than this a place at either end of the list says little. */
export const USUAL_RATINGS = 25;
export const RANKING_PAGE = 50, RANKING_MOST = 200;

export type RankingQuery = {
  lowest: boolean;
  /** Ends of addresses: "texas", "austin-tx", "east-austin". A city needs its state, a neighborhood its city. */
  state?: string; city?: string; area?: string;
  /** "local", or the id of a chain. */
  shop?: string;
  type?: typeof SHOP_TYPES[number];
  by: typeof RANKED_BY[number];
  ratings: number;
  show: number;
};
export type SearchParams = Record<string, string | string[] | undefined>;

const one = <T,>(list: readonly T[], value: unknown): T | undefined => list.find(item => String(item) === value);
const slug = (value: unknown) => typeof value === 'string' && /^[a-z0-9-]{1,80}$/.test(value) ? value : undefined;

/** Anything unknown in the address is left out, so every address opens a list. */
export function parseRanking(params: SearchParams, state?: string): RankingQuery {
  const city = state ? slug(params.city) : undefined, shop = slug(params.shop), show = Number(params.show);
  return {
    lowest: params.order === 'lowest', state, city, area: city ? slug(params.area) : undefined,
    shop: shop && (shop === 'local' || getBrand(shop)) ? shop : undefined,
    type: one(SHOP_TYPES, params.type), by: one(RANKED_BY, params.by) ?? 'score',
    ratings: one(LEAST_RATINGS, params.ratings) ?? USUAL_RATINGS,
    show: Number.isInteger(show) ? Math.min(RANKING_MOST, Math.max(RANKING_PAGE, show)) : RANKING_PAGE,
  };
}

/** The address of a list, without what goes without saying. */
export function rankingPath({lowest, state, city, area, shop, type, by, ratings, show}: RankingQuery): string {
  const params = new URLSearchParams();
  if (lowest) params.set('order', 'lowest');
  if (city) params.set('city', city);
  if (city && area) params.set('area', area);
  if (shop) params.set('shop', shop);
  if (type) params.set('type', type);
  if (by !== 'score') params.set('by', by);
  if (ratings !== USUAL_RATINGS) params.set('ratings', String(ratings));
  if (show !== RANKING_PAGE) params.set('show', String(show));
  return `/rankings${state ? `/${state}` : ''}${params.size ? `?${params}` : ''}`;
}
