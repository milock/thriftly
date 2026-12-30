import {getBrand, storeBrandId} from '@/lib/brands';
import {parseHours} from '@/lib/hours';
import {localizedPath} from '@/i18n/routing';
import type {Store} from '@/lib/types';

// Safe for client components: nothing here reads the bundled dataset.

/**
 * The name people search for. The Salvation Army and Out of the Closet publish internal
 * labels ("Danville Store Pickup"), so their pages carry the brand instead.
 */
export function storeLabel(store: Pick<Store, 'name' | 'brandId' | 'operatorType'>): string {
  const brand = storeBrandId(store);
  return brand === 'salvation-army' || brand === 'out-of-the-closet' ? getBrand(brand)!.name : store.name;
}

/** "goodwill-258-livingston-street-brooklyn-ny": readable, and stable while the address is. */
export function storeSlug(store: Pick<Store, 'name' | 'brandId' | 'operatorType' | 'street' | 'locality' | 'region'>): string {
  return [storeLabel(store), store.street, store.locality, store.region].filter(Boolean).join(' ')
    .normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** A published store gets a page once we know its hours. Without them the page adds little to its card. */
export function hasStorePage(store: Pick<Store, 'street' | 'openingHours'>): boolean {
  return !!store.street && parseHours(store.openingHours) !== null;
}

/**
 * The store's page, or null when it has none. Use it in a plain anchor: a document load is
 * what applies the wider security policy that Google's panel needs (next.config.ts).
 */
export function storeHref(store: Store, locale: string): string | null {
  return hasStorePage(store) ? localizedPath(`/stores/${storeSlug(store)}`, locale) : null;
}
