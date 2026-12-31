import type {Metadata} from 'next';
import {GeistSans} from 'geist/font/sans';
import {HydrationMarker} from '@/components/hydration-marker';
import {buttonVariants} from '@/components/ui/button';
import './globals.css';

export const metadata: Metadata = {title: 'Page not found | Thriftly'};

// The same choice the theme switch stores, read before the first paint.
const theme = `try{var t=localStorage.getItem('theme');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

/**
 * For addresses outside the site's languages, which have no layout or messages to use. Everyone
 * else gets app/[locale]/not-found.tsx. Plain anchors, because the site itself has to load.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${GeistSans.variable} h-full`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html: theme}} /></head>
      <body className="min-h-full bg-background text-foreground antialiased">
        <main className="page-width page-body">
          <h1 className="type-page max-w-[18ch]">There is no page at this address.</h1>
          <p className="mt-4 max-w-[48ch] text-lg leading-relaxed text-muted-foreground">It may have moved, or it never existed. The stores are still there.</p>
          <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/search" className={buttonVariants({variant: 'brand', size: 'lg'})}>Find stores near me</a>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">Thriftly home</a>
          </p>
        </main>
        <HydrationMarker />
      </body>
    </html>
  );
}
