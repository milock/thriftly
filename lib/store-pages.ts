import {CITIES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {localFirst, localShopTest} from '@/lib/local-shops';
import {allBundledStores, closedStores, locateBundledStores} from '@/lib/locate';
import {matchesBrands, storeBrandId} from '@/lib/brands';
import {hasStorePage, storeLabel, storeSlug} from '@/lib/store-link';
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

let thinCache: Map<string, ScoredStore> | null = null;
/**
 * Every other published store with an address, open or closed, whose hours we do not know. Their
 * pages are built on the first visit, not with the site, and are never offered to search engines.
 */
function thinPages(): Map<string, ScoredStore> {
  return thinCache ??= new Map([...closedStores(), ...allBundledStores()]
    .filter(store => store.street && !pages().has(storeSlug(store)) && !closedPages().has(storeSlug(store)))
    .map(store => [storeSlug(store), store]));
}

export function storeBySlug(slug: string): ScoredStore | undefined { return pages().get(slug) ?? closedPages().get(slug) ?? thinPages().get(slug); }

/** Search engines get a store's page when it says when to come, or that the store is closed for now. */
export function isIndexed(store: ScoredStore): boolean { return hasStorePage(store) && store.closure !== 'permanent'; }

let localCache: ReturnType<typeof localShopTest> | null = null;
/** An independent shop rooted in one area. The operators' own lists are chains, whatever they call a branch. */
export function isLocalShop(store: ScoredStore): boolean {
  localCache ??= localShopTest(allBundledStores());
  return !storeBrandId(store) && localCache({...store, name: storeLabel(store)});
}

/** The closest other listed shops of any brand, measured from this store. Local shops get their head start. Out in the country, where few are close, it looks twice as far. */
export function storesNearby(store: ScoredStore, limit = 6): ScoredStore[] {
  const within = (miles: number) => locateBundledStores(store.location, miles).filter(other => other.id !== store.id);
  let others = within(15);
  if (others.length < 3) others = within(30);
  return localFirst(others, other => other.distanceMiles, isLocalShop).slice(0, limit);
}

/** The city whose list of independent shops includes this one. Only San Diego has that list today. */
export function independentCityFor(store: ScoredStore): City | undefined {
  const city = CITIES.find(({slug}) => slug === 'san-diego-ca'), center = city && cityCentroid(city.slug);
  return store.operatorType === 'independent' && center && haversineMiles(center, store.location) <= city.radiusMiles ? city : undefined;
}

/** The closest city page of this store's brand that lists the store. */
export function cityPageFor(store: ScoredStore): City | undefined {
  const brand = storeBrandId(store);
  if (!brand || !matchesBrands(store, [brand])) return undefined;
  let best: {city: City; miles: number} | undefined;
  for (const city of CITIES) {
    const center = cityCentroid(city.slug);
    const miles = center ? haversineMiles(center, store.location) : Infinity;
    if (miles <= city.radiusMiles && miles < (best?.miles ?? Infinity)) best = {city, miles};
  }
  return best?.city;
}

/** What the operator's own locator says happens at this address. */
export function storeServices(store: Pick<Store, 'sourceTags'>): {retail: boolean; donations: boolean} {
  const services = (store.sourceTags?.store_categories ?? '').split(',').map(value => value.trim().toLowerCase());
  return {retail: services.includes('retail store'), donations: services.includes('donation center')};
}
