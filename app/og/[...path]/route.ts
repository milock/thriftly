import {isLocale} from '@/i18n/routing';
import {linkImage} from '@/lib/link-image';
import {sitePage} from '@/lib/site-page';

/**
 * Every image is drawn when its link is first shared and kept in Vercel's CDN cache until the next release. Images made
 * with the site, or kept as force-static, go to storage that Vercel charges for by size, and crawlers ask for one per page.
 */
export const dynamic = 'force-dynamic';
const KEEP = 'public, max-age=0, s-maxage=31536000';

/** /og/en.png is the home page, /og/es/goodwill/tampa-fl.png is the Spanish page for Tampa. */
export async function GET(request: Request, {params}: {params: Promise<{path: string[]}>}) {
  // The cache keeps one image per address, so an address with anything added would draw the image again.
  const url = new URL(request.url);
  if (url.search) return new Response(null, {status: 308, headers: {Location: url.pathname, 'Cache-Control': KEEP}});
  const {path} = await params, last = path.at(-1) ?? '';
  const [locale, ...segments] = [...path.slice(0, -1), last.replace(/\.png$/, '')];
  const page = last.endsWith('.png') && isLocale(locale) ? sitePage(`/${segments.join('/')}`) : null;
  if (!page) return new Response('Not found', {status: 404});
  const image = linkImage(page, locale);
  image.headers.set('Cache-Control', KEEP);
  return image;
}
