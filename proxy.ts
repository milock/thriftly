import createMiddleware from 'next-intl/middleware';
import {NextResponse, type NextRequest} from 'next/server';
import {routing} from './i18n/routing';

const handleLocale = createMiddleware(routing);
const STORE_PAGE = /^\/stores\/[a-z0-9-]+$/;
const TRANSLATED_STORE = new RegExp(`^/(${routing.locales.filter(locale => locale !== routing.defaultLocale).join('|')})(/stores/[a-z0-9-]+)$`);

export default function proxy(request: NextRequest) {
  // An AI tool that asks for Markdown gets the store page's plain-text copy.
  if (STORE_PAGE.test(request.nextUrl.pathname) && request.headers.get('accept')?.includes('text/markdown')) {
    return NextResponse.rewrite(new URL(`/md${request.nextUrl.pathname}`, request.url));
  }
  // Store pages in other languages are made by their own route, which costs nothing to store (app/[locale]/translated).
  const translated = TRANSLATED_STORE.exec(request.nextUrl.pathname);
  if (translated) {
    const url = request.nextUrl.clone();
    url.pathname = `/${translated[1]}/translated${translated[2]}`;
    return NextResponse.rewrite(url);
  }
  return handleLocale(request);
}
export const config = {
  matcher: ['/((?!api|md/|_next|_vercel|.*\\..*).*)'],
};
