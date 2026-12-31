import {describe, expect, it} from 'vitest';
import sitemap from '@/app/sitemap';
import closures from '@/data/store-closures.json';
import {allBundledStores, closedStores, locateBundledStores} from '@/lib/locate';
import {parseStoreClosures} from '@/lib/store-closures';
import {storeSlug} from '@/lib/store-link';
import {closedStoresWithPages, storeBySlug, storesNearby} from '@/lib/store-pages';

describe('closed stores', () => {
  it('skips rows it cannot read', () => {
    expect(parseStoreClosures(null).size).toBe(0);
    expect([...parseStoreClosures({records: [{storeId: 'a', closure: 'permanent'}, {storeId: 'b', closure: 'maybe'}, null, {closure: 'temporary'}]})]).toEqual([['a', 'permanent']]);
  });
  it('are in no list, search or sitemap', () => {
    const ids = new Set(closures.records.map(record => record.storeId));
    expect(closedStores().length).toBeGreaterThan(0);
    expect(allBundledStores().some(store => ids.has(store.id))).toBe(false);
    const paths = new Set(sitemap().map(entry => entry.url.split('/').at(-1)));
    for (const store of closedStores()) expect(paths.has(storeSlug(store))).toBe(false);
    for (const store of closedStores().slice(0, 3)) {
      expect(locateBundledStores(store.location, 1).some(other => other.id === store.id)).toBe(false);
      expect(storesNearby(store).some(other => ids.has(other.id))).toBe(false);
    }
  });
  it('keep their own page, which knows the store is closed', () => {
    expect(closedStoresWithPages().length).toBeGreaterThan(0);
    for (const store of closedStoresWithPages()) expect(storeBySlug(storeSlug(store))?.closure).toMatch(/permanent|temporary/);
  });
});
