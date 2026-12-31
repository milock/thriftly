import {describe, expect, it} from 'vitest';
import {allBundledStores} from '@/lib/locate';
import {streetName} from '@/lib/listed-store';
import {hasStorePage, storeHref, storeLabel, storeSlug} from '@/lib/store-link';
import {cityPageFor, closedStoresWithPages, independentCityFor, isIndexed, isLocalShop, storeBySlug, storeServices, storesNearby, storesWithPages} from '@/lib/store-pages';
import sitemap from '@/app/sitemap';
import {SITE_URL} from '@/lib/seo';

const LIVINGSTON = 'goodwill-258-livingston-street-brooklyn-ny';

describe('store pages', () => {
  const pages = storesWithPages();
  const store = storeBySlug(LIVINGSTON)!;
  it('covers every published store with hours, each at its own readable address', () => {
    expect(pages.length).toBeGreaterThan(500);
    expect(pages).toHaveLength(allBundledStores().filter(hasStorePage).length);
    for (const page of pages) {
      expect(storeSlug(page)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(storeBySlug(storeSlug(page))?.id).toBe(page.id);
    }
  });
  it('links to no store without hours or a street', () => {
    expect(storeHref({...store, openingHours: undefined}, 'en')).toBeNull();
    expect(storeHref({...store, street: undefined}, 'en')).toBeNull();
    expect(storeHref(store, 'en')).toBe(`/stores/${LIVINGSTON}`);
    expect(storeHref(store, 'es')).toBe(`/es/stores/${LIVINGSTON}`);
  });
  it('keeps a page without hours out of search results and the sitemap', () => {
    const thin = allBundledStores().filter(other => other.street && !hasStorePage(other));
    expect(thin.length).toBeGreaterThan(0);
    const listed = new Set(sitemap().map(entry => entry.url));
    for (const other of thin) {
      const page = storeBySlug(storeSlug(other));
      expect(page?.id).toBe(other.id);
      expect(isIndexed(page!)).toBe(false);
      expect(listed.has(`${SITE_URL}/stores/${storeSlug(other)}`)).toBe(false);
    }
    expect(pages.every(isIndexed)).toBe(true);
    for (const closed of closedStoresWithPages()) expect(isIndexed(closed)).toBe(closed.closure === 'temporary');
    expect(storeBySlug('no-such-store')).toBeUndefined();
  });
  it('marks independent shops as local, never a chain', () => {
    const local = allBundledStores().filter(isLocalShop);
    expect(local.length).toBeGreaterThan(0);
    expect(local.every(shop => shop.operatorType === 'independent')).toBe(true);
    expect(local.every(shop => independentCityFor(shop)?.slug === 'san-diego-ca')).toBe(true);
    expect(isLocalShop(store)).toBe(false);
    expect(independentCityFor(store)).toBeUndefined();
  });
  it('names a branch by its street, without the number', () => {
    expect(streetName('258 Livingston Street')).toBe('Livingston Street');
    expect(streetName('15750 - 32nd Ave. N.')).toBe('32nd Ave. N.');
    expect(streetName('3739 - A High Point Road')).toBe('High Point Road');
    expect(streetName('45-934 Kamehameha Hwy')).toBe('Kamehameha Hwy');
    expect(streetName('12B N. Main St')).toBe('N. Main St');
    expect(streetName('5th Ave')).toBe('5th Ave');
    expect(streetName(undefined)).toBe('');
  });
  it('uses the brand where the operator publishes internal labels', () => {
    expect(storeLabel({name: 'Danville Store Pickup', brandId: 'salvation-army'})).toBe('Salvation Army');
    expect(storeLabel({name: 'Value Village', brandId: 'savers'})).toBe('Value Village');
    expect(storeLabel({name: 'Father Joe’s Villages', operatorType: 'independent'})).toBe('Father Joe’s Villages');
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
  it('lists each page once in the sitemap, in English', () => {
    const urls = sitemap().map(entry => entry.url).filter(url => url.includes('/stores/'));
    expect(urls).toHaveLength(pages.length);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every(url => url.startsWith(`${SITE_URL}/stores/`))).toBe(true);
  });
});
