/**
 * The store page in every language but English. proxy.ts sends /es/stores/<slug> here; the address people see stays.
 * Next.js keeps a page it makes on a first visit in storage that Vercel charges for by size, and six languages of
 * 26,000 stores filled it again after each release. These are made when asked for and kept in Vercel's free CDN
 * cache instead (next.config.ts). English pages, the ones people land on most, stay in storage.
 */
export const dynamic = 'force-dynamic';
export {default, generateMetadata} from '@/app/[locale]/stores/[slug]/page';
