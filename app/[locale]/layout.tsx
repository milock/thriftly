import type {Metadata, Viewport} from 'next';
import {HydrationMarker} from "@/components/hydration-marker";
import {GoogleAnalytics} from "@/components/google-analytics";
import {EngagementEvents} from "@/components/engagement-events";
import {notFound} from 'next/navigation';
import {NextIntlClientProvider} from 'next-intl';
import {getMessages, getTranslations, setRequestLocale} from 'next-intl/server';
import {GeistSans} from 'geist/font/sans';
import {Analytics} from '@vercel/analytics/next';
import {ThemeProvider} from '@/components/theme-provider';
import {JsonLd} from '@/components/json-ld';
import {isLocale, locales} from '@/i18n/routing';
import {pageMetadata, SITE_URL} from '@/lib/seo';
import {siteSchema} from '@/lib/site-schema';
import '../globals.css';

export function generateStaticParams() { return locales.map(locale=>({locale})); }
export const viewport: Viewport = {
  width:'device-width',initialScale:1,viewportFit:'cover',
  themeColor:[{media:'(prefers-color-scheme: light)',color:'#fafafa'},{media:'(prefers-color-scheme: dark)',color:'#18181b'}],
};
export async function generateMetadata({params}:{params:Promise<{locale:string}>}):Promise<Metadata> {
  const {locale}=await params;
  // Also for the not-found page, which cannot read the language of a prerendered address itself.
  setRequestLocale(isLocale(locale) ? locale : 'en');
  if(!isLocale(locale)) notFound();
  const t=await getTranslations({locale,namespace:'pages'});
  // The home page has no title of its own, so it shows this one.
  const {title,...home}=pageMetadata(t('meta.homeTitle'),t('meta.homeDescription'),'/',true,locale) as Metadata & {title:{absolute:string}};
  return {
    ...home,
    metadataBase:new URL(SITE_URL),
    title:{default:title.absolute,template:'%s | Thriftly'},
    applicationName:'Thriftly',creator:'Thriftly',category:'lifestyle',manifest:'/manifest.webmanifest',
  };
}
export default async function LocaleLayout({children,params}:{children:React.ReactNode;params:Promise<{locale:string}>}) {
  const {locale}=await params;
  if(!isLocale(locale)) { setRequestLocale('en'); notFound(); }
  setRequestLocale(locale);
  const messages=await getMessages();
  const ui=await getTranslations({locale,namespace:"ui"});
  return <html lang={locale} dir={locale==='ar'?'rtl':'ltr'} className={`${GeistSans.variable} h-full`} suppressHydrationWarning>
    <body className="bg-background text-foreground min-h-full antialiased">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[1000] focus:rounded-md focus:bg-background focus:p-4 focus:text-foreground">{ui("skipMain")}</a>
      <JsonLd data={{'@context':'https://schema.org','@graph':siteSchema()}}/>
      <NextIntlClientProvider messages={messages}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>{children}</ThemeProvider>
      </NextIntlClientProvider>
      <Analytics/>
      <GoogleAnalytics/>
      <EngagementEvents/>
      <HydrationMarker/>
    </body>
  </html>;
}
