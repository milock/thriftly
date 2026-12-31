import {getBrand, storeBrandId} from '@/lib/brands';
import {localizedPath} from '@/i18n/routing';
import type {ScoredStore} from '@/lib/types';

// Safe for client components: nothing here reads the bundled dataset.

/**
 * The name people search for. The Salvation Army and Out of the Closet publish internal
 * labels ("Danville Store Pickup"), so their pages carry the brand instead.
 */
export function storeLabel(store: Pick<ScoredStore, 'name' | 'brandId' | 'operatorType' | 'cid'>): string {
  const brand = storeBrandId(store);
  return brand === 'salvation-army' || brand === 'out-of-the-closet' ? getBrand(brand)!.name : store.name;
}

/**
 * "Goodwill" for "Goodwill NYNJ Store & Donation Center", for a title with no room for both the
 * name and the hours. An outlet still says so, and a place that only takes donations keeps its
 * name, because "Goodwill" alone would promise a shop.
 */
export function shortStoreLabel(store: Pick<ScoredStore, 'name' | 'brandId' | 'operatorType' | 'cid'>): string {
  const name = storeLabel(store);
  if (storeBrandId(store) !== 'goodwill' || !/goodwill/i.test(name)) return name;
  if (/outlet/i.test(name)) return 'Goodwill Outlet';
  return /donat/i.test(name) && !/store|shop|boutique/i.test(name) ? name : 'Goodwill';
}

/** "goodwill-258-livingston-street-brooklyn-ny": readable, and stable while the address is. */
export function storeSlug(store: Pick<ScoredStore, 'name' | 'brandId' | 'operatorType' | 'street' | 'locality' | 'region' | 'slug' | 'cid'>): string {
  return store.slug ?? [storeLabel(store), store.street, store.locality, store.region].filter(Boolean).join(' ')
    .normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** A page that lists link to and search engines may show. Without an address there is none, and an unlisted store's is only for old links. */
export function hasStorePage(store: Pick<ScoredStore, 'street' | 'unlisted'>): boolean {
  return !!store.street && !store.unlisted;
}

/** The store's page, or null without one. Use it in a plain anchor: lists are long, and none of their pages should be fetched ahead. */
export function storeHref(store: ScoredStore, locale: string): string | null {
  return hasStorePage(store) ? localizedPath(`/stores/${storeSlug(store)}`, locale) : null;
}
