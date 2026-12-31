import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import sitemap from '@/app/sitemap';
import {INDEXNOW_KEY, INDEXNOW_KEY_LOCATION, INDEXNOW_MAX_URLS, changedPaths, indexNowBatches, localizedUrls, pageFingerprints, sitemapUrls} from '@/lib/indexnow';
import {BRANDS, matchesBrands} from '@/lib/brands';
import {CITIES} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {locateBundledStores} from '@/lib/locate';
import {SITE_URL} from '@/lib/seo';
import {locales} from '@/i18n/routing';

const STATIC_PATHS = ['/', '/search', '/privacy', '/terms', '/how-we-score'];

describe('IndexNow', () => {
  it('serves a valid key from a root key file', () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-zA-Z0-9-]{8,128}$/);
    expect(readFileSync(join(process.cwd(), 'public', `${INDEXNOW_KEY}.txt`), 'utf8').trim()).toBe(INDEXNOW_KEY);
    expect(INDEXNOW_KEY_LOCATION).toBe(`${SITE_URL}/${INDEXNOW_KEY}.txt`);
    // The locale middleware must leave the key file alone.
    const source = readFileSync(join(process.cwd(), 'proxy.ts'), 'utf8').match(/matcher:\s*\['(.+?)'\]/)![1].replace(/\\\\/g, '\\');
    const matcher = new RegExp(`^${source}$`);
    expect(matcher.test('/goodwill/denver-co')).toBe(true);
    expect(matcher.test(`/${INDEXNOW_KEY}.txt`)).toBe(false);
  });

  it('fingerprints every data-driven sitemap page', () => {
    const english = sitemap().map(entry => entry.url.slice(SITE_URL.length) || '/').filter(path => !locales.some(locale => locale !== 'en' && (path === `/${locale}` || path.startsWith(`/${locale}/`))));
    const fingerprints = pageFingerprints();
    expect(Object.keys(fingerprints).sort()).toEqual(english.filter(path => !STATIC_PATHS.includes(path)).sort());
    expect(pageFingerprints()).toEqual(fingerprints);
  }, 30_000);

  it('covers every city page that has stores, and no empty one', () => {
    const fingerprints = pageFingerprints();
    for (const city of CITIES) {
      const center = cityCentroid(city.slug), stores = center ? locateBundledStores(center, city.radiusMiles) : [];
      expect(`/thrift-stores/${city.slug}` in fingerprints, city.slug).toBe(stores.length > 0);
      for (const brand of BRANDS) expect(`/${brand.id}/${city.slug}` in fingerprints, `${brand.id} ${city.slug}`).toBe(stores.some(store => matchesBrands(store, [brand.id])));
    }
  }, 30_000);

  it('finds added, removed and edited pages', () => {
    expect(changedPaths({'/a': '1', '/b': '2', '/c': '3'}, {'/a': '1', '/b': '9', '/d': '4'})).toEqual(['/b', '/c', '/d']);
    expect(changedPaths({'/a': '1'}, {'/a': '1'})).toEqual([]);
  });

  it('reads the live text sitemap, and nothing that is not one', () => {
    expect(sitemapUrls(`${SITE_URL}/\n${SITE_URL}/stores/a\n${SITE_URL}/stores/a\n`)).toEqual([`${SITE_URL}/`, `${SITE_URL}/stores/a`]);
    expect(() => sitemapUrls('')).toThrow('empty');
    expect(() => sitemapUrls('<!doctype html>')).toThrow('Not a sitemap');
    expect(() => sitemapUrls(`${SITE_URL}.example.com/`)).toThrow('Not a sitemap');
  });

  it('submits every locale and stays within the per-request limit', () => {
    expect(localizedUrls(['/goodwill/denver-co'])).toContain(`${SITE_URL}/es/goodwill/denver-co`);
    expect(localizedUrls(['/goodwill/denver-co'])).toHaveLength(locales.length);
    const urls = Array.from({length: INDEXNOW_MAX_URLS + 5}, (_, i) => `${SITE_URL}/p${i}`);
    const batches = indexNowBatches(urls);
    expect(batches.map(batch => batch.urlList.length)).toEqual([INDEXNOW_MAX_URLS, 5]);
    expect(batches[0]).toMatchObject({host: 'www.thriftly.xyz', key: INDEXNOW_KEY, keyLocation: INDEXNOW_KEY_LOCATION});
  });
});
