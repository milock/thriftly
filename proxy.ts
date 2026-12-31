import createMiddleware from 'next-intl/middleware';
import {NextResponse, type NextRequest} from 'next/server';
import {routing} from './i18n/routing';

const handleLocale = createMiddleware(routing);
const STORE_PAGE = /^\/stores\/(?:examples\/)?[a-z0-9-]+$/;

export default function proxy(request: NextRequest) {
  // An AI tool that asks for Markdown gets the store page's plain-text copy.
  if (STORE_PAGE.test(request.nextUrl.pathname) && request.headers.get('accept')?.includes('text/markdown')) {
    return NextResponse.rewrite(new URL(`/md${request.nextUrl.pathname}`, request.url));
  }
  return handleLocale(request);
}
export const config = {
  matcher: ['/((?!api|md/|_next|_vercel|.*\\..*).*)'],
};
