import {describe, expect, it} from 'vitest';
import {allBundledStores} from '@/lib/locate';
import {streetName} from '@/lib/listed-store';
import {hasStorePage, storeHref, shortStoreLabel, storeLabel, storeSlug} from '@/lib/store-link';
import {cityPageFor, closedStoresWithPages, independentCityFor, isIndexed, isLocalShop, storeBySlug, storeServices, storesNearby, storesWithPages} from '@/lib/store-pages';
import sitemap from '@/app/sitemap';
import {SITE_URL} from '@/lib/seo';

const LIVINGSTON = 'goodwill-258-livingston-street-brooklyn-ny';

describe('store pages', () => {
  const pages = storesWithPages();
  const store = storeBySlug(LIVINGSTON)!;
  it('covers every published store with a street, each at its own readable address', () => {
    expect(pages.length).toBeGreaterThan(500);
    expect(pages).toHaveLength(allBundledStores().filter(hasStorePage).length);
    for (const page of pages) {
      expect(storeSlug(page)).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(storeBySlug(storeSlug(page))?.id).toBe(page.id);
    }
  });
  it('links to no store without a street, and to none the last check did not find', () => {
    expect(storeHref({...store, unlisted: true}, 'en')).toBeNull();
    expect(storeHref({...store, street: undefined}, 'en')).toBeNull();
    expect(storeHref(store, 'en')).toBe(`/stores/${LIVINGSTON}`);
    expect(storeHref(store, 'es')).toBe(`/es/stores/${LIVINGSTON}`);
  });
  it('keeps a page with neither hours nor ratings out of search results and the sitemap', () => {
    const thin = pages.filter(page => !page.openingHours), listed = new Set(sitemap().map(entry => entry.url));
    expect(thin.length).toBeGreaterThan(0);
    for (const page of thin) {
      expect(isIndexed(page)).toBe(false);
      expect(isIndexed({...page, reviewCount: 5})).toBe(true);
      expect(listed.has(`${SITE_URL}/stores/${storeSlug(page)}`)).toBe(false);
    }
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
  it('shortens a Goodwill name only when it still says what is there', () => {
    const short = (name: string, brandId = 'goodwill') => shortStoreLabel({name, brandId});
    expect(short('Goodwill NYNJ Store & Donation Center')).toBe('Goodwill');
    expect(short('Goodwill Outlet and Donation Station')).toBe('Goodwill Outlet');
    expect(short('Goodwill Donation Station')).toBe('Goodwill Donation Station');
    expect(short('Value Village', 'savers')).toBe('Value Village');
    expect(shortStoreLabel({name: 'Goodwill Industries Thrift', operatorType: 'independent'})).toBe('Goodwill Industries Thrift');
  });

  it('uses the brand where the operator publishes internal labels', () => {
    expect(storeLabel({name: 'Danville Store Pickup', brandId: 'salvation-army'})).toBe('Salvation Army');
    expect(storeLabel({name: 'Value Village', brandId: 'savers'})).toBe('Value Village');
    expect(storeLabel({name: 'Father Joe’s Villages', operatorType: 'independent'})).toBe('Father Joe’s Villages');
  });
  it('lists the closest other shops first, never the store itself', () => {
    const nearby = storesNearby(store);
    expect(nearby).toHaveLength(9);
    expect(nearby.map(other => other.id)).not.toContain(store.id);
    expect(nearby.map(other => other.distanceMiles)).toEqual(nearby.map(other => other.distanceMiles).sort((a, b) => a - b));
  });
  it('links back to the city page that lists the store', () => {
    expect(cityPageFor(store)).toMatchObject({city: {slug: 'new-york-ny'}, base: 'goodwill'});
  });
  it('repeats only the services the operator lists', () => {
    expect(storeServices(store)).toEqual({retail: true, donations: true});
    expect(storeServices({})).toEqual({retail: false, donations: false});
  });
  it('lists each page once in the sitemap, in English', () => {
    const urls = sitemap().map(entry => entry.url).filter(url => url.includes('/stores/'));
    expect(urls).toHaveLength(pages.filter(isIndexed).length);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every(url => url.startsWith(`${SITE_URL}/stores/`))).toBe(true);
  });
});
