import {sitemapFile} from '@/lib/sitemap';

export const dynamic = 'force-static';
export const GET = () => sitemapFile('stores-northeast');
