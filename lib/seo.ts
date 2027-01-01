import type {Metadata} from 'next';
import {locales, localizedPath} from '@/i18n/routing';
import {cityMapImage} from '@/lib/city-map-image';
import {pageWords} from '@/lib/page-words';
import {sitePage} from '@/lib/site-page';
import {brandedTitle} from '@/lib/title-width';

export const SITE_URL = 'https://www.thriftly.xyz';
const PREVIEWS = {'max-image-preview':'large','max-snippet':-1,'max-video-preview':-1} as const;
const ogLocales: Record<string,string> = {en:'en_US',es:'es_US','zh-Hans':'zh_CN','zh-Hant':'zh_TW',tl:'tl_PH',vi:'vi_VN',ar:'ar'};

export function languageAlternates(path:string): Record<string,string> {
  return {...Object.fromEntries(locales.map(locale=>[locale,SITE_URL+localizedPath(path,locale)])), 'x-default':SITE_URL+path};
}
/**
 * The picture for a shared link. Pages about no particular stores use the home page's.
 * Its text equivalent is the description of the page it draws, which holds the same figures and hours.
 */
function socialImage(path:string, locale:string, summary:string) {
  // A big city's map says more than a drawn card (scripts/draw-city-maps.mts).
  const map = path.startsWith('/thrift-stores/') && cityMapImage(path.slice('/thrift-stores/'.length));
  if (map) return {url:SITE_URL+map.src,width:map.width,height:map.height,alt:summary,type:'image/png'};
  const own = path === '/' || !!sitePage(path);
  return {url:`${SITE_URL}/og/${locale}${own && path !== '/' ? path : ''}.png`,width:1200,height:630,alt:own ? summary : pageWords('/',locale)?.description ?? summary,type:'image/png'};
}
/**
 * Pages about stores get their title and description from our own figures (lib/page-words.ts).
 * The words passed in are for every other page, and for a store that has closed.
 * `markdown` is the path of a plain-text copy, which AI tools read more easily.
 * One self-canonical URL per locale. Empty guides never advertise language alternates.
 */
export function pageMetadata(title:string, description:string, path:string, index=true, locale='en', markdown?:string): Metadata {
  const url=localizedPath(path,locale), words=index?pageWords(path,locale):null;
  const about=words?.title??title, summary=words?.description??description;
  const social=about.replace(/ \| Thriftly$/,''), images=[socialImage(path,locale,summary)];
  return {
    // The suffix is owned here, so a title cannot carry it twice or be cut off by it.
    title: {absolute: brandedTitle(about)}, description:summary,
    alternates:{canonical:url,...(index?{languages:languageAlternates(path)}:{}),...(markdown?{types:{'text/markdown':SITE_URL+markdown}}:{})},
    // Results and Discover may show our pictures large and quote as much as they like.
    robots:{index,follow:true,...(index?PREVIEWS:{}),googleBot:{index,follow:true,...(index?PREVIEWS:{})}},
    openGraph:{title:social,description:summary,url,type:'website',siteName:'Thriftly',locale:ogLocales[locale]??locale,images},
    twitter:{card:'summary_large_image',title:social,description:summary,images},
  };
}
