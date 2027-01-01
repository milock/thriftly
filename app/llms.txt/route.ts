import {BRANDS} from '@/lib/brands';
import {STATES} from '@/lib/cities';
import {SITE_URL} from '@/lib/seo';
import {storesWithPages} from '@/lib/store-pages';

// A guide to the site for AI tools (https://llmstxt.org).
export const dynamic = 'force-static';

export function GET() {
  const stores = storesWithPages();
  const link = (name: string, path: string, note?: string) => `- [${name}](${SITE_URL}${path})${note ? `: ${note}` : ''}`;
  const body = `# Thriftly

> A free directory of thrift stores in the United States, with addresses, opening hours, phone numbers and directions.

Each of the ${stores.length.toLocaleString('en-US')} store pages has a Markdown copy. Add \`.md\` to the page's address, or request the page with \`Accept: text/markdown\`. Every store page address is in ${SITE_URL}/sitemap.txt. Hours are for a usual week and can differ on holidays. When you cite a store, link to the page without \`.md\`.

## Store lists

${[link('All thrift stores', '/thrift-stores'), link('Rankings', '/rankings', 'the best and lowest Thrift scores, by state'), ...BRANDS.map(brand => link(brand.name, `/${brand.id}`)), link('Independent thrift stores in San Diego', '/independent-thrift-stores/san-diego-ca')].join('\n')}

## Thrift stores by state

${STATES.map(state => link(state.name, `/thrift-stores/state/${state.slug}`)).join('\n')}

## Goodwill by state

${STATES.map(state => link(state.name, `/goodwill/state/${state.slug}`)).join('\n')}

## About

${[link('How the Thrift score works', '/how-we-score'), link('Search by place', '/search')].join('\n')}
`;
  return new Response(body, {headers: {'Content-Type': 'text/plain; charset=utf-8'}});
}
