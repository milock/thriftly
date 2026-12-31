import {CITIES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {localFirst} from '@/lib/local-shops';
import {parseHours} from '@/lib/hours';
import {allBundledStores, closedStores, locateBundledStores, unlistedStores} from '@/lib/locate';
import {storeBrandId} from '@/lib/brands';
import {hasStorePage, storeSlug} from '@/lib/store-link';
import type {ScoredStore, Store} from '@/lib/types';

let pagesCache: Map<string, ScoredStore> | null = null;
function pages(): Map<string, ScoredStore> {
  return pagesCache ??= new Map(allBundledStores().filter(hasStorePage).map(store => [storeSlug(store), store]));
}

export function storesWithPages(): ScoredStore[] { return [...pages().values()]; }

let closedCache: Map<string, ScoredStore> | null = null;
/** Pages that stay up to say the store has closed. An open store at the same address wins. */
function closedPages(): Map<string, ScoredStore> {
  return closedCache ??= new Map(closedStores().filter(store => hasStorePage(store) && !pages().has(storeSlug(store))).map(store => [storeSlug(store), store]));
}
export function closedStoresWithPages(): ScoredStore[] { return [...closedPages().values()]; }

let quietCache: Map<string, ScoredStore> | null = null;
/** Stores the last check did not find. The page stays for people who follow an old link. */
function quietPages(): Map<string, ScoredStore> {
  return quietCache ??= new Map(unlistedStores().filter(store => store.street).map(store => [storeSlug(store), store]));
}

export function storeBySlug(slug: string): ScoredStore | undefined { return pages().get(slug) ?? closedPages().get(slug) ?? quietPages().get(slug); }

/** Enough people have rated it to say something. */
const RATED = 5;
/** Search engines get a page that helps somebody go: it has hours or ratings, and the store is not gone. */
export function isIndexed(store: ScoredStore): boolean {
  return hasStorePage(store) && store.closure !== 'permanent' && (!!store.closure || parseHours(store.openingHours) !== null || (store.reviewCount ?? 0) >= RATED);
}

/** The pages made with the site: the stores most people look for. The rest are made on their first visit and kept. */
export function popularStores(limit = 300): ScoredStore[] {
  return storesWithPages().sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0)).slice(0, limit);
}

/** An independent shop rooted in one area. */
export const isLocalShop = (store: ScoredStore): boolean => !!store.local;

/** The closest other listed shops of any brand, measured from this store. Local shops get their head start. Out in the country, where few are close, it looks twice as far. */
export function storesNearby(store: ScoredStore, limit = 9): ScoredStore[] {
  const within = (miles: number) => locateBundledStores(store.location, miles).filter(other => other.id !== store.id);
  let others = within(15);
  if (others.length < 3) others = within(30);
  return localFirst(others, other => other.distanceMiles, isLocalShop).slice(0, limit);
}

/** The city whose list of independent shops includes this one. Only San Diego has that list today. */
export function independentCityFor(store: ScoredStore): City | undefined {
  const city = CITIES.find(({slug}) => slug === 'san-diego-ca'), center = city && cityCentroid(city.slug);
  return store.local && center && haversineMiles(center, store.location) <= city.radiusMiles ? city : undefined;
}

/** The closest city page that lists this store: its brand's, or the one with every store. */
export function cityPageFor(store: ScoredStore): {city: City; base: string} | undefined {
  let best: {city: City; miles: number} | undefined;
  for (const city of CITIES) {
    const center = cityCentroid(city.slug), miles = center ? haversineMiles(center, store.location) : Infinity;
    if (miles <= city.radiusMiles && miles < (best?.miles ?? Infinity)) best = {city, miles};
  }
  return best && {city: best.city, base: storeBrandId(store) ?? 'thrift-stores'};
}

/** What the operator's own locator says happens at this address. */
export function storeServices(store: Pick<Store, 'sourceTags'>): {retail: boolean; donations: boolean} {
  const services = (store.sourceTags?.store_categories ?? '').split(',').map(value => value.trim().toLowerCase());
  return {retail: services.includes('retail store'), donations: services.includes('donation center')};
}
