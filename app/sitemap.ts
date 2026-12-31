import type {MetadataRoute} from 'next';
import {SITEMAPS, sitemapEntries} from '@/lib/sitemap';

/**
 * Every page in one file, at the address search engines already know. It fits the limit of
 * 50,000 addresses with room for about 40,000 stores. /sitemap-index.xml lists the same
 * pages in a file per kind.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapEntries(SITEMAPS);
}
