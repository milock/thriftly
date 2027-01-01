import {createHash} from 'node:crypto';
import {CITIES, STATES} from '@/lib/cities';
import {BRANDS, matchesBrands} from '@/lib/brands';
import {cityCentroid} from '@/lib/city-data';
import {allBundledStores, locateBundledStores} from '@/lib/locate';
import {SITE_URL} from '@/lib/seo';
import {locales, localizedPath} from '@/i18n/routing';
import {losAngelesOutlets} from '@/lib/outlets';
import {isIndexed, storesWithPages} from '@/lib/store-pages';
import {storeSlug} from '@/lib/store-link';
import {listedAreas} from '@/lib/areas';
import {usualRanking} from '@/lib/rankings';
import {listedTowns} from '@/lib/towns';
import type {ScoredStore} from '@/lib/types';

// IndexNow (https://www.indexnow.org/documentation) tells Bing, Yandex, Naver,
// Seznam and other participating search engines when pages change. The key is
// public by design: search engines confirm it by reading /<key>.txt on the site.
export const INDEXNOW_KEY = 'f0cc8f07c4897a08422c36333acdb916';
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_KEY_LOCATION = `${SITE_URL}/${INDEXNOW_KEY}.txt`;
/** The protocol accepts at most 10,000 URLs in one POST. */
export const INDEXNOW_MAX_URLS = 10_000;

// Only what a store contributes to a rendered page. Source fetch times and other
// bookkeeping fields change on every refresh and would flag every page as changed.
function storeDigest(store: ScoredStore): string {
  return JSON.stringify([
    store.id, store.name, store.brandId ?? null, store.operatorType ?? null,
    store.location.lat, store.location.lon, store.address ?? null, store.street ?? null,
    store.neighborhood ?? null, store.locality ?? null, store.region ?? null,
    store.openingHours ?? null, store.facilityType ?? null, store.website ?? null, store.phone ?? null,
    store.zip ?? null, store.sourceTags?.store_categories ?? null,
    store.score?.total == null ? null : Math.round(store.score.total),
  ]);
}

function hash(parts: readonly string[]): string {
  return createHash('sha256').update([...parts].sort().join('\n')).digest('hex').slice(0, 16);
}

/**
 * A short fingerprint of the store data behind every data-driven page in the
 * sitemap, keyed by unlocalized path. Two snapshots differ for a path when that
 * page's stores were added, removed or edited. Static pages (home, search, legal,
 * how we score) are left out: a data refresh never changes them.
 */
export function pageFingerprints(): Record<string, string> {
  const out: Record<string, string> = {};
  const citiesByBrand = new Map<string, string[]>();
  const goodwillCitiesByState = new Map<string, string[]>();
  for (const city of CITIES) {
    const center = cityCentroid(city.slug);
    if (!center) continue;
    const stores = locateBundledStores(center, city.radiusMiles);
    if (!stores.length) continue;
    out[`/thrift-stores/${city.slug}`] = hash(stores.map(storeDigest));
    if (city.slug === 'san-diego-ca') {
      const independent = stores.filter(store => store.operatorType === 'independent');
      if (independent.length) out[`/independent-thrift-stores/${city.slug}`] = hash(independent.map(storeDigest));
    }
    for (const brand of BRANDS) {
      const branded = stores.filter(store => matchesBrands(store, [brand.id]));
      if (!branded.length) continue;
      const path = `/${brand.id}/${city.slug}`;
      out[path] = hash(branded.map(storeDigest));
      citiesByBrand.set(brand.id, [...(citiesByBrand.get(brand.id) ?? []), `${path}:${branded.length}`]);
      if (brand.id === 'goodwill') goodwillCitiesByState.set(city.state, [...(goodwillCitiesByState.get(city.state) ?? []), `${path}:${branded.length}`]);
    }
  }
  for (const town of listedTowns()) out[`/thrift-stores/${town.slug}`] = hash(town.stores.map(storeDigest));
  for (const area of listedAreas()) out[`/thrift-stores/${area.slug}`] = hash(area.stores.map(storeDigest));
  for (const state of [undefined, ...STATES.map(({slug}) => slug)]) {
    const ranked = usualRanking(state);
    if (ranked.length) out[`/rankings${state ? `/${state}` : ''}`] = hash(ranked.map(storeDigest));
  }
  // Hubs list the cities that have stores and a store count.
  const all = allBundledStores();
  const allCities = Object.keys(out).filter(path => /^\/thrift-stores\/[^/]+$/.test(path));
  out['/thrift-stores'] = hash([...allCities, `count:${all.length}`]);
  for (const brand of BRANDS) {
    const count = all.filter(store => matchesBrands(store, [brand.id])).length;
    out[`/${brand.id}`] = hash([...(citiesByBrand.get(brand.id) ?? []), `count:${count}`]);
  }
  for (const state of STATES) out[`/goodwill/state/${state.slug}`] = hash(goodwillCitiesByState.get(state.code) ?? []);
  const byState = Map.groupBy(all, store => store.region);
  for (const state of STATES) out[`/thrift-stores/state/${state.slug}`] = hash((byState.get(state.code) ?? []).map(store => `${store.id} ${store.name} ${store.locality}`));
  const outlets = losAngelesOutlets();
  if (outlets.length) out['/goodwill/los-angeles-ca/outlets'] = hash(outlets.map(storeDigest));
  for (const store of storesWithPages().filter(isIndexed)) out[`/stores/${storeSlug(store)}`] = hash([storeDigest(store)]);
  return out;
}

/** Paths that were added, removed or changed between two fingerprint snapshots. */
export function changedPaths(before: Record<string, string>, after: Record<string, string>): string[] {
  const paths = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...paths].filter(path => before[path] !== after[path]).sort();
}

/** Every locale's absolute URL for each path. Store, town and neighborhood pages go in once, in English, as in the sitemap: their hreflang links lead to the rest. */
export function localizedUrls(paths: readonly string[]): string[] {
  const once = new Set([...listedTowns(), ...listedAreas()].map(({slug}) => `/thrift-stores/${slug}`));
  return locales.flatMap(locale => paths.filter(path => locale === 'en' || !(path.startsWith('/stores/') || once.has(path))).map(path => SITE_URL + localizedPath(path, locale)));
}

/** The addresses in a text sitemap. Anything else means the site answered with some other page. */
export function sitemapUrls(text: string): string[] {
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
  const other = lines.find(line => line !== SITE_URL && !line.startsWith(`${SITE_URL}/`));
  if (!lines.length || other) throw new Error(`Not a sitemap of ${SITE_URL}: ${other?.slice(0, 100) ?? 'empty'}`);
  return [...new Set(lines)];
}

export function indexNowBatches(urls: readonly string[]): {host: string; key: string; keyLocation: string; urlList: string[]}[] {
  const host = new URL(SITE_URL).host;
  const batches = [];
  for (let start = 0; start < urls.length; start += INDEXNOW_MAX_URLS) {
    batches.push({host, key: INDEXNOW_KEY, keyLocation: INDEXNOW_KEY_LOCATION, urlList: urls.slice(start, start + INDEXNOW_MAX_URLS)});
  }
  return batches;
}
