import type {MetadataRoute} from 'next';
import {locales, localizedPath} from '@/i18n/routing';
import {BRANDS} from '@/lib/brands';
import {STATES} from '@/lib/cities';
import {pageFingerprints} from '@/lib/indexnow';
import {pageDate} from '@/lib/page-dates';
import {SITE_URL} from '@/lib/seo';
import {cityMapImage} from '@/lib/city-map-image';
import {storeDetail} from '@/lib/locate';
import {isIndexed, storeBySlug, storesWithPages} from '@/lib/store-pages';
import {storePhoto} from '@/lib/store-photo';
import {listedAreas} from '@/lib/areas';
import {listedTowns} from '@/lib/towns';
import type {ScoredStore} from '@/lib/types';
import {storeSlug} from '@/lib/store-link';

/**
 * The site's indexable pages by kind. Search Console reports on each sitemap file on its own,
 * so a file per kind shows which kind gets indexed. Store pages are split by census region,
 * which keeps a store in the same file as new stores are added.
 */
export const SITEMAPS = ['pages', 'directories', 'cities', 'towns', 'neighborhoods', 'stores-west', 'stores-midwest', 'stores-south', 'stores-northeast'] as const;
export type SitemapName = typeof SITEMAPS[number];

const REGIONS: Record<string, string> = {
  west: 'AK AZ CA CO HI ID MT NM NV OR UT WA WY',
  midwest: 'IA IL IN KS MI MN MO ND NE OH SD WI',
  northeast: 'CT MA ME NH NJ NY PA RI VT',
};
/** The South takes the rest: its own states, D.C. and the territories. */
const regionOf = (state = '') => Object.keys(REGIONS).find(region => REGIONS[region].split(' ').includes(state)) ?? 'south';

/** Unlocalized paths. A city page is listed only while it has stores, because it is noindex without them. */
export function sitemapPaths(name: SitemapName, fingerprints = pageFingerprints()): string[] {
  if (name === 'pages') return ['/', '/search', '/privacy', '/terms', '/how-we-score'];
  if (name === 'directories') return ['/thrift-stores', ...BRANDS.map(brand => `/${brand.id}`), ...STATES.flatMap(state => [`/goodwill/state/${state.slug}`, `/thrift-stores/state/${state.slug}`]), ...Object.keys(fingerprints).filter(path => path.startsWith('/rankings'))];
  if (name === 'towns') return listedTowns().map(town => `/thrift-stores/${town.slug}`);
  if (name === 'neighborhoods') return listedAreas().map(area => `/thrift-stores/${area.slug}`);
  if (name !== 'cities') return storesWithPages().filter(store => isIndexed(store) && name === `stores-${regionOf(store.region)}`).map(store => `/stores/${storeSlug(store)}`);
  // Fingerprints cover every page with stores: the directories, the towns and their neighborhoods, the store pages and these.
  const directories = new Set([...sitemapPaths('directories', fingerprints), ...sitemapPaths('towns', fingerprints), ...sitemapPaths('neighborhoods', fingerprints)]);
  return Object.keys(fingerprints).filter(path => !path.startsWith('/stores/') && !directories.has(path));
}

/**
 * Store, town and neighborhood pages are listed once, in English. Their hreflang links lead to the other languages,
 * so the sitemap does not grow by seven addresses for every store. hreflang itself stays in
 * the pages: Google treats a second copy here as equal and sees no gain from having both.
 */
export function sitemapEntries(names: readonly SitemapName[], fingerprints = pageFingerprints()): MetadataRoute.Sitemap {
  return names.flatMap(name => {
    const paths = sitemapPaths(name, fingerprints);
    return (name.startsWith('stores-') || name === 'towns' || name === 'neighborhoods' ? ['en' as const] : locales).flatMap(locale => paths.map(path => {
      const store = path.startsWith('/stores/') ? storeBySlug(path.slice('/stores/'.length)) : undefined;
      const lastModified = pageDate(path, fingerprints) ?? (store && storeDate(store)), images = pictures(path, store);
      return {url: SITE_URL + localizedPath(path, locale), ...(lastModified ? {lastModified} : {}), ...(images.length ? {images} : {})};
    }));
  });
}

/** The day all store pages were last rewritten, or the day the listing on this one was checked if that is later. The page's structured data gives the same day. */
export const storeDate = (store: ScoredStore): string => [STORE_PAGES, (storeDetail(store.id).sourceUpdatedAt ?? '').slice(0, 10)].sort().at(-1)!;
const STORE_PAGES = '2026-12-31';

/** The pictures image search should know: the store's photo, or the city's map. */
function pictures(path: string, store?: ScoredStore): string[] {
  const own = store ? storePhoto(store, 'large') : path.startsWith('/thrift-stores/') ? cityMapImage(path.slice('/thrift-stores/'.length))?.src : null;
  return own ? [SITE_URL + own] : [];
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const xml = (root: string, items: string[]) => new Response(
  `<?xml version="1.0" encoding="UTF-8"?>\n<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${items.join('\n')}\n</${root}>\n`,
  {headers: {'Content-Type': 'application/xml; charset=utf-8'}},
);

/** The body of /sitemap-<name>.xml. */
export function sitemapFile(name: SitemapName): Response {
  return xml('urlset', sitemapEntries([name]).map(({url, lastModified, images}) => `<url><loc>${escape(url)}</loc>${lastModified ? `<lastmod>${lastModified}</lastmod>` : ''}${(images ?? []).map(image => `<image:image><image:loc>${escape(image)}</image:loc></image:image>`).join('')}</url>`));
}

/** The body of /sitemap-index.xml. A file is as new as the newest page in it. */
export function sitemapIndex(): Response {
  const fingerprints = pageFingerprints();
  return xml('sitemapindex', SITEMAPS.flatMap(name => {
    const entries = sitemapEntries([name], fingerprints);
    if (!entries.length) return [];
    const newest = entries.map(entry => String(entry.lastModified ?? '')).sort().at(-1);
    return [`<sitemap><loc>${SITE_URL}/sitemap-${name}.xml</loc>${newest ? `<lastmod>${newest}</lastmod>` : ''}</sitemap>`];
  }));
}
