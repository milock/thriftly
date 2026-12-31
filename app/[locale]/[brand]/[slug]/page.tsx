import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {BRANDS, getBrand, matchesBrands} from '@/lib/brands';
import {CITIES, getCity} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {mostShowHours, nearbyCities} from '@/lib/city-pages';
import {datasetGeneratedAt, locateBundledStores} from '@/lib/locate';
import {pageMetadata, SITE_URL} from '@/lib/seo';
import {localizedPath} from '@/i18n/routing';
import {CityHeader, CityFooter} from '@/components/city/chrome';
import {InfoDisclosure} from '@/components/info-disclosure';
import {CityStores} from '@/components/city/city-stores';
import {BrandNavigation} from '@/components/city/brand-navigation';
import {JsonLd} from '@/components/json-ld';
import {storeSchema} from '@/lib/store-schema';
import {nearestFirst} from '@/lib/distance';

export const revalidate = 86400;
export function generateStaticParams() {
  return CITIES.flatMap(city => {
    const center = cityCentroid(city.slug);
    if (!center) return [];
    const stores = locateBundledStores(center, city.radiusMiles);
    return ['thrift-stores', ...BRANDS.filter(b => b.id !== 'goodwill').map(b => b.id)]
      .filter(id => id === 'thrift-stores' ? stores.length > 0 : stores.some(store => store.brandId === id))
      .map(brand => ({brand, slug: city.slug}));
  });
}
function resolve(id: string, slug: string) {
  const brand = id === 'thrift-stores' ? null : getBrand(id);
  const city = getCity(slug);
  if ((id !== 'thrift-stores' && (!brand || id === 'goodwill')) || !city) notFound();
  const center = cityCentroid(city.slug);
  const stores = center ? locateBundledStores(center, city.radiusMiles, brand ? [brand.id] : []) : [];
  return {brand, city, center, stores};
}
export async function generateMetadata({params}: {params: Promise<{locale: string; brand: string; slug: string}>}): Promise<Metadata> {
  const {locale, brand: id, slug} = await params; setRequestLocale(locale); const {brand, city, stores} = resolve(id, slug);
  const t = await getTranslations({locale, namespace: 'directory'}); const place = `${city.city}, ${city.state}`;
  const count = stores.length; const hours = mostShowHours(stores);
  const title = !count ? (brand ? t('cityBrandTitle', {brand: brand.name, place}) : t('cityAllTitle', {place}))
    : brand ? t(hours ? 'cityBrandMetaHours' : 'cityBrandMeta', {brand: brand.name, count, place}) : t(hours ? 'cityAllMetaHours' : 'cityAllMeta', {count, place});
  const desc = !stores.length ? t('cityEmptyDescription', {place}) : brand ? t(hours ? 'cityBrandDescriptionHours' : 'cityBrandDescription', {brand: brand.name, count, radius: city.radiusMiles, place}) : t(hours ? 'cityAllDescriptionHours' : 'cityAllDescription', {count, radius: city.radiusMiles, place});
  return pageMetadata(title, desc, `/${id}/${slug}`, stores.length > 0, locale);
}
export default async function DirectoryCity({params}: {params: Promise<{locale: string; brand: string; slug: string}>}) {
  const {locale, brand: id, slug} = await params; setRequestLocale(locale); const {brand, city, center, stores} = resolve(id, slug);
  const t = await getTranslations({locale, namespace: 'directory'}); const p = await getTranslations({locale, namespace: 'pages'});
  const place = `${city.city}, ${city.state}`; const title = brand ? t('cityBrandTitle', {brand: brand.name, place}) : t('cityAllTitle', {place});
  const hubTitle = brand ? t('brandTitle', {brand: brand.name}) : t('allTitle');
  const date = datasetGeneratedAt(brand ? [brand.id] : []);
  const nearby = nearbyCities(city, brand ? [brand.id] : []);
  const representedBrands = BRANDS.filter(b => stores.some(store => matchesBrands(store, [b.id])));
  const url = (path: string) => SITE_URL + localizedPath(path, locale);
  const jsonLd = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: p('home'), item: url('/')},
      {'@type': 'ListItem', position: 2, name: hubTitle, item: url(`/${id}`)},
      {'@type': 'ListItem', position: 3, name: place, item: url(`/${id}/${slug}`)},
    ]},
    ...(stores.length ? [{'@type': 'ItemList', name: title, numberOfItems: stores.length, itemListElement: nearestFirst(stores).slice(0, 20).map((store, i) => ({'@type': 'ListItem', position: i + 1, item: storeSchema(store)}))}] : []),
  ]};
  const mapHref = center ? `/search?lat=${center.lat}&lon=${center.lon}&radius=${city.radiusMiles}&label=${encodeURIComponent(place)}${brand ? `&brands=${brand.id}` : ''}` : '/search';
  return <div className="flex min-h-dvh flex-col"><JsonLd data={jsonLd}/><CityHeader/><main id="main-content" tabIndex={-1} className="flex-1"><div className="site-gutter mx-auto max-w-3xl py-6 sm:py-12">
    <nav aria-label={p('breadcrumb')} className="text-sm text-muted-foreground"><Link href="/">{p('home')}</Link> / <Link href={`/${id}`}>{hubTitle}</Link> / {place}</nav>
    <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
    <p className="mt-3 text-muted-foreground">{!stores.length ? t('cityEmpty', {city: city.city}) : brand ? t('cityBrandIntro', {count: stores.length, brand: brand.name, radius: city.radiusMiles, city: city.city}) : t('cityAllIntro', {count: stores.length, radius: city.radiusMiles, city: city.city})}</p>
    <div className="mt-3 flex flex-wrap items-center gap-x-4"><Link href={mapHref} className="inline-flex min-h-11 items-center rounded-md bg-brand px-4 text-sm font-medium text-brand-foreground">{t('openMap')}</Link><Link href="/how-we-score" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{p('methodShort')}</Link><InfoDisclosure label={t('coverageLabel')}><p>{!brand && representedBrands.length === 1 && !stores.some(store => store.operatorType === 'independent') ? t('singleBrandCoverage', {brand: representedBrands[0].name}) : t('coverageNote')}</p></InfoDisclosure></div>
    <BrandNavigation city={city} active={id}/>
    {stores.length > 0 && <section className="mt-4"><h2 className="sr-only">{t('cityResults', {city: city.city})}</h2><div><CityStores initial={stores} cityName={city.city} lat={center?.lat} lon={center?.lon} radiusMiles={city.radiusMiles} brandIds={brand ? [brand.id] : []} generatedAt={date} initialDateLabel={date ? new Intl.DateTimeFormat(locale, {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(date)) : undefined}/></div></section>}
    <InfoDisclosure label={t('coverageLabel')}><p>{date && <>{t('sourceDate', {date: new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC'}).format(new Date(date))})}. </>}{t('independent')}</p></InfoDisclosure>
    {nearby.length > 0 && <section className="mt-12"><h2 className="text-xl font-semibold tracking-tight">{t('nearbyCities')}</h2><div className="mt-4 grid grid-cols-1 gap-x-8 min-[400px]:grid-cols-2 sm:grid-cols-3">{nearby.map(other => <Link key={other.slug} href={`/${id}/${other.slug}`} prefetch={false} className="min-h-12 border-b border-border py-3 text-sm font-medium hover:text-brand">{other.city}, {other.state}</Link>)}</div></section>}
    <Link href={`/${id}`} className="mt-8 inline-block underline">{t('browseCities')}</Link>
  </div></main><CityFooter/></div>;
}
