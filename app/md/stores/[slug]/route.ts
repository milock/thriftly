import {movedPage} from '@/lib/locate';
import {prerendered} from '@/lib/prerender';
import {SITE_URL} from '@/lib/seo';
import {markdownResponse, storeMarkdown} from '@/lib/store-markdown';
import {storeSlug} from '@/lib/store-link';
import {isIndexed, popularStores, storeBySlug, storesNearby} from '@/lib/store-pages';

// Served as /stores/<slug>.md (next.config.ts), and to tools that ask a store page for Markdown (proxy.ts).
export const dynamic = 'force-static';
/** Like the pages: the best known stores with the site, the rest on their first visit. */
export function generateStaticParams() {
  return prerendered(popularStores().map(store => ({slug: storeSlug(store)})));
}

export async function GET(_: Request, {params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  const store = storeBySlug(slug), moved = store ? undefined : movedPage(slug);
  if (moved) return Response.redirect(`${SITE_URL}/stores/${moved}.md`, 308);
  return store ? markdownResponse(storeMarkdown(store, storesNearby(store)), `/stores/${slug}`, isIndexed(store)) : new Response('Not found\n', {status: 404});
}
