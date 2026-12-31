import type {MetadataRoute} from 'next';
import {locales, localizedPath} from '@/i18n/routing';
import {BRANDS} from '@/lib/brands';
import {STATES} from '@/lib/cities';
import {pageFingerprints} from '@/lib/indexnow';
import {pageDate} from '@/lib/page-dates';
import {SITE_URL} from '@/lib/seo';
import {isIndexed, storesWithPages} from '@/lib/store-pages';
import {storeSlug} from '@/lib/store-link';

/**
 * The site's indexable pages by kind. Search Console reports on each sitemap file on its own,
 * so a file per kind shows which kind gets indexed. Store pages are split by census region,
 * which keeps a store in the same file as new stores are added.
 */
export const SITEMAPS = ['pages', 'directories', 'cities', 'stores-west', 'stores-midwest', 'stores-south', 'stores-northeast'] as const;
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
  if (name === 'directories') return ['/thrift-stores', ...BRANDS.map(brand => `/${brand.id}`), ...STATES.map(state => `/goodwill/state/${state.slug}`)];
  if (name !== 'cities') return storesWithPages().filter(store => isIndexed(store) && name === `stores-${regionOf(store.region)}`).map(store => `/stores/${storeSlug(store)}`);
  // Fingerprints cover every page with stores: the directories, the store pages and these.
  const directories = new Set(sitemapPaths('directories', fingerprints));
  return Object.keys(fingerprints).filter(path => !path.startsWith('/stores/') && !directories.has(path));
}

/**
 * Store pages are listed once, in English. Their hreflang links lead to the other languages,
 * so the sitemap does not grow by seven addresses for every store. hreflang itself stays in
 * the pages: Google treats a second copy here as equal and sees no gain from having both.
 */
export function sitemapEntries(names: readonly SitemapName[], fingerprints = pageFingerprints()): MetadataRoute.Sitemap {
  return names.flatMap(name => {
    const paths = sitemapPaths(name, fingerprints);
    return (name.startsWith('stores-') ? ['en' as const] : locales).flatMap(locale => paths.map(path => {
      const lastModified = pageDate(path, fingerprints);
      return {url: SITE_URL + localizedPath(path, locale), ...(lastModified ? {lastModified} : {})};
    }));
  });
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const xml = (root: string, items: string[]) => new Response(
  `<?xml version="1.0" encoding="UTF-8"?>\n<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join('\n')}\n</${root}>\n`,
  {headers: {'Content-Type': 'application/xml; charset=utf-8'}},
);

/** The body of /sitemap-<name>.xml. */
export function sitemapFile(name: SitemapName): Response {
  return xml('urlset', sitemapEntries([name]).map(({url, lastModified}) => `<url><loc>${escape(url)}</loc>${lastModified ? `<lastmod>${lastModified}</lastmod>` : ''}</url>`));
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
