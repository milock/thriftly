import {markdownResponse, storeMarkdown} from '@/lib/store-markdown';
import {storeSlug} from '@/lib/store-link';
import {closedStoresWithPages, storeBySlug, storesNearby, storesWithPages} from '@/lib/store-pages';

// Served as /stores/<slug>.md (next.config.ts), and to tools that ask a store page for Markdown (proxy.ts).
export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() {
  return [...storesWithPages(), ...closedStoresWithPages()].map(store => ({slug: storeSlug(store)}));
}

export async function GET(_: Request, {params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  const store = storeBySlug(slug);
  return store ? markdownResponse(storeMarkdown(store, storesNearby(store)), `/stores/${slug}`) : new Response('Not found\n', {status: 404});
}
