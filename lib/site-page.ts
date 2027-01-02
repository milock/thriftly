import {getArea, type Area} from '@/lib/areas';
import {getBrand, matchesBrands, type StoreBrand} from '@/lib/brands';
import {getCity, getState, type City, type StateEntry} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {allBundledStores, locateBundledStores} from '@/lib/locate';
import {storeBySlug} from '@/lib/store-pages';
import {getTown} from '@/lib/towns';
import type {LatLng, ScoredStore} from '@/lib/types';

/**
 * What a page of the site is about, read from its unlocalized path. Titles, descriptions
 * and link preview images all start here, so they describe the same stores.
 */
export type SitePage =
  | {kind: 'home' | 'search' | 'all'; stores: readonly ScoredStore[]}
  | {kind: 'brand'; brand: StoreBrand; stores: readonly ScoredStore[]}
  | {kind: 'state'; state: StateEntry; brand?: StoreBrand; stores: readonly ScoredStore[]}
  /** Without a brand it is the page for every thrift store around the city. A town's page has only what is in it. */
  | {kind: 'city'; city: City; center: LatLng; brand?: StoreBrand; town?: true; area?: Area; stores: readonly ScoredStore[]}
  | {kind: 'independent'; city: City; center: LatLng; stores: readonly ScoredStore[]}
  | {kind: 'store'; store: ScoredStore};

/** Null for a page with no stores to describe, such as the legal pages or an empty city. */
export function sitePage(path: string): SitePage | null {
  const page = resolve(path);
  return page && ('store' in page || page.stores.length) ? page : null;
}

function resolve(path: string): SitePage | null {
  const [first = '', second, third, ...rest] = path.split('/').slice(1);
  if (rest.length) return null;
  if (!second) {
    if (first === '' || first === 'search') return {kind: first ? 'search' : 'home', stores: allBundledStores()};
    if (first === 'thrift-stores') return {kind: 'all', stores: allBundledStores()};
    const brand = getBrand(first);
    return brand ? {kind: 'brand', brand, stores: allBundledStores().filter(store => matchesBrands(store, [brand.id]))} : null;
  }
  if ((first === 'goodwill' || first === 'thrift-stores') && second === 'state' && third) {
    const state = getState(third);
    const chain = getBrand(first);
    return state ? {kind: 'state', state, brand: chain, stores: allBundledStores().filter(store => store.region === state.code && matchesBrands(store, chain ? [chain.id] : []))} : null;
  }
  if (first === 'thrift-stores' && third) {
    const area = getArea(second, third);
    return area ? {kind: 'city', city: area, center: area.center, town: true, area, stores: area.stores} : null;
  }
  if (third) return null;
  if (first === 'stores') {
    const store = storeBySlug(second);
    return store ? {kind: 'store', store} : null;
  }
  const city = getCity(second), center = cityCentroid(second), brand = getBrand(first);
  if (!city || !center) {
    const town = first === 'thrift-stores' ? getTown(second) : undefined;
    return town ? {kind: 'city', city: town, center: town.center, town: true, stores: town.stores} : null;
  }
  if (first === 'independent-thrift-stores') return {kind: 'independent', city, center, stores: locateBundledStores(center, city.radiusMiles, ['independent'])};
  if (first !== 'thrift-stores' && !brand) return null;
  return {kind: 'city', city, center, brand, stores: locateBundledStores(center, city.radiusMiles, brand ? [brand.id] : [])};
}

/** Stores the visitor can plan around, because their hours are known. */
export function withHours(stores: readonly ScoredStore[]): number {
  return stores.filter(store => store.openingHours).length;
}

/** What each store in a list has in common, the most frequent first. */
export function tally<T extends string>(stores: readonly ScoredStore[], of: (store: ScoredStore) => T | undefined): [T, number][] {
  const counts = new Map<T, number>();
  for (const store of stores) { const key = of(store); if (key) counts.set(key, (counts.get(key) ?? 0) + 1); }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
