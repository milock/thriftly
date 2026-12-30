import {CITIES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles, nearestFirst} from '@/lib/distance';
import {allBundledStores, locateBundledStores} from '@/lib/locate';
import {matchesBrands, storeBrandId} from '@/lib/brands';
import type {ScoredStore, Store} from '@/lib/types';

/**
 * Stores with their own page. One listing while the design is being reviewed: the page is
 * English only, noindex, out of the sitemap and linked from nowhere.
 */
const PREVIEW_STORE_IDS = ['way/640977682'];

/** "goodwill-258-livingston-street-brooklyn-ny": readable, and stable while the address is. */
export function storeSlug(store: Pick<Store, 'name' | 'street' | 'locality' | 'region'>): string {
  return [store.name, store.street, store.locality, store.region].filter(Boolean).join(' ')
    .normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function storesWithPages(): ScoredStore[] {
  return allBundledStores().filter(store => PREVIEW_STORE_IDS.includes(store.id));
}

export function storeBySlug(slug: string): ScoredStore | undefined {
  return storesWithPages().find(store => storeSlug(store) === slug);
}

/** The closest other listed shops of any brand, measured from this store. */
export function storesNearby(store: ScoredStore, limit = 6, radiusMiles = 15): ScoredStore[] {
  return nearestFirst(locateBundledStores(store.location, radiusMiles)).filter(other => other.id !== store.id).slice(0, limit);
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
