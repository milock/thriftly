import {describe, expect, it} from 'vitest';
import {allBundledStores} from '@/lib/locate';
import {cityPageFor, storeBySlug, storeServices, storeSlug, storesNearby, storesWithPages} from '@/lib/store-pages';
import sitemap from '@/app/sitemap';

describe('store pages', () => {
  const [store] = storesWithPages();
  it('gives every listed store its own readable address', () => {
    expect(storeSlug(store)).toBe('goodwill-258-livingston-street-brooklyn-ny');
    expect(storeBySlug(storeSlug(store))?.id).toBe(store.id);
    const slugs = allBundledStores().map(storeSlug);
    expect(slugs.every(slug => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))).toBe(true);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
  it('lists the closest other shops first, never the store itself', () => {
    const nearby = storesNearby(store);
    expect(nearby).toHaveLength(6);
    expect(nearby.map(other => other.id)).not.toContain(store.id);
    expect(nearby.map(other => other.distanceMiles)).toEqual(nearby.map(other => other.distanceMiles).sort((a, b) => a - b));
  });
  it('links back to the city page that lists the store', () => {
    expect(cityPageFor(store)?.slug).toBe('new-york-ny');
  });
  it('repeats only the services the operator lists', () => {
    expect(storeServices(store)).toEqual({retail: true, donations: true});
    expect(storeServices({})).toEqual({retail: false, donations: false});
  });
  it('stays out of the sitemap while the design is in review', () => {
    expect(sitemap().some(entry => entry.url.includes('/stores/'))).toBe(false);
  });
});
