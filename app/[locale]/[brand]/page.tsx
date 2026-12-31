import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {BRANDS, getBrand} from '@/lib/brands';
import {pageMetadata, SITE_URL} from '@/lib/seo';
import {localizedPath} from '@/i18n/routing';
import {CityHeader, CityFooter} from '@/components/city/chrome';
import {chainsIn, hubStates, hubStores} from '@/components/directory/data';
import {AboutChain, EVERY_STORE, EveryStore, HubHero, OtherChains, TopCities} from '@/components/directory/hub';
import {HubQuestions} from '@/components/directory/hub-questions';
import {LocalShops, Section} from '@/components/directory/parts';
import {StateGroups} from '@/components/directory/state-groups';
import {JsonLd} from '@/components/json-ld';

export const revalidate = 86400;
export function generateStaticParams() { return ['thrift-stores', ...BRANDS.filter(b => b.id !== 'goodwill').map(b => b.id)].map(brand => ({brand})); }
function resolve(id: string) { if (id === 'thrift-stores') return undefined; const brand = getBrand(id); if (!brand || id === 'goodwill') notFound(); return brand; }

export async function generateMetadata({params}: {params: Promise<{locale: string; brand: string}>}): Promise<Metadata> {
  const {locale, brand: id} = await params; setRequestLocale(locale); const brand = resolve(id);
  const t = await getTranslations({locale, namespace: 'directory'});
  const count = hubStores(id).length;
  return pageMetadata(brand ? t('brandMeta', {brand: brand.name, count}) : t('allMeta', {count}), brand ? t('brandDescription', {brand: brand.name}) : t('allDescription'), `/${id}`, true, locale);
}

export default async function DirectoryHub({params}: {params: Promise<{locale: string; brand: string}>}) {
  const {locale, brand: id} = await params; setRequestLocale(locale); const brand = resolve(id);
  const t = await getTranslations({locale, namespace: 'directory'}); const p = await getTranslations({locale, namespace: 'pages'});
  const title = brand ? t('brandTitle', {brand: brand.name}) : t('allTitle');
  const states = hubStates(id, locale);
  const jsonLd = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    {'@type': 'ListItem', position: 1, name: p('home'), item: SITE_URL + localizedPath('', locale)},
    {'@type': 'ListItem', position: 2, name: title, item: SITE_URL + localizedPath(`/${id}`, locale)},
  ]};
  // The whole directory has hundreds of towns without a page. The field above finds them; the list keeps to cities.
  const listed = brand ? states : states.map(state => ({...state, places: state.places.filter(place => !place[2])})).filter(state => state.places.length);
  const chains = brand ? undefined : Object.fromEntries(states.map(({code}) => [code, chainsIn(code).map(({brand, count}) => [brand.id, brand.name, count] as const)]));
  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLd}/>
      <CityHeader/>
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className="page-width page-body">
          <HubHero hub={id} brand={brand} title={title} here={title} states={states}/>
          {hubStores(id).length <= EVERY_STORE ? <EveryStore hub={id}/> : <>
            <Section title={t('pickState')} note={t('pickStateNote')}><StateGroups hub={id} states={listed} chains={chains}/></Section>
            {!brand && <LocalShops/>}
            <TopCities hub={id}/>
          </>}
          {brand && <><AboutChain hub={id} brand={brand}/><LocalShops brief/></>}
          <OtherChains hub={id}/>
          <HubQuestions brand={brand}/>
        </div>
      </main>
      <CityFooter/>
    </div>
  );
}
