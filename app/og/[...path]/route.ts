import {isLocale, locales} from '@/i18n/routing';
import {BRANDS} from '@/lib/brands';
import {linkImage} from '@/lib/link-image';
import {sitePage} from '@/lib/site-page';

// The country maps are the most shared and the slowest to draw, so the build draws those few.
// Every other image is drawn when its link is first shared and kept until the next deployment.
export const dynamic = 'force-static';
export function generateStaticParams() {
  return locales.flatMap(locale => [{path: [`${locale}.png`]}, ...BRANDS.map(brand => ({path: [locale, `${brand.id}.png`]}))]);
}

/** /og/en.png is the home page, /og/es/goodwill/tampa-fl.png is the Spanish page for Tampa. */
export async function GET(_request: Request, {params}: {params: Promise<{path: string[]}>}) {
  const {path} = await params, last = path.at(-1) ?? '';
  const [locale, ...segments] = [...path.slice(0, -1), last.replace(/\.png$/, '')];
  const page = last.endsWith('.png') && isLocale(locale) ? sitePage(`/${segments.join('/')}`) : null;
  return page ? linkImage(page, locale) : new Response('Not found', {status: 404});
}
