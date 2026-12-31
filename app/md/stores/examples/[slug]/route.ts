import {EXAMPLES} from '@/lib/example-stores';
import {SITE_URL} from '@/lib/seo';
import {listedStoreMarkdown, markdownResponse} from '@/lib/store-markdown';

// The Markdown copies of the example pages. They move into md/stores/[slug] with them.
export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() { return Object.keys(EXAMPLES).map(slug => ({slug})); }

export async function GET(_: Request, {params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params, path = `/stores/examples/${slug}`;
  const response = EXAMPLES[slug] ? markdownResponse(listedStoreMarkdown(EXAMPLES[slug], SITE_URL + path), path) : new Response('Not found\n', {status: 404});
  response.headers.set('X-Robots-Tag', 'noindex');
  return response;
}
