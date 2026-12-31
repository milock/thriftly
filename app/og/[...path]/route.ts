import {isLocale} from '@/i18n/routing';
import {linkImage} from '@/lib/link-image';
import {sitePage} from '@/lib/site-page';

// Drawn when a link is first shared and then kept until the next deployment. Drawing all of
// them ahead of time would add thousands of images to every build.
export const dynamic = 'force-static';
export function generateStaticParams() {
  return [];
}

/** /og/en.png is the home page, /og/es/goodwill/tampa-fl.png is the Spanish page for Tampa. */
export async function GET(_request: Request, {params}: {params: Promise<{path: string[]}>}) {
  const {path} = await params, last = path.at(-1) ?? '';
  const [locale, ...segments] = [...path.slice(0, -1), last.replace(/\.png$/, '')];
  const page = last.endsWith('.png') && isLocale(locale) ? sitePage(`/${segments.join('/')}`) : null;
  return page ? linkImage(page, locale) : new Response('Not found', {status: 404});
}
