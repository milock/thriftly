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
import {CityPage, LocalShops} from '@/components/city/city-page';
import {Coverage} from '@/components/city/coverage';
import {NearbyCities} from '@/components/city/nearby-cities';
import {Questions} from '@/components/city/questions';
import {cityOrder} from '@/components/city/rows';
import {storeSchema} from '@/lib/store-schema';

export const revalidate = 86400;
/** English pages are made with the site. The other languages' are made on their first visit and kept, so a deploy stays quick. */
export function generateStaticParams({params}: {params: {locale: string}}) {
  return params.locale !== 'en' ? [] : CITIES.flatMap(city => {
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
  return {brand, city, stores};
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
  const {locale, brand: id, slug} = await params; setRequestLocale(locale); const {brand, city, stores} = resolve(id, slug);
  const t = await getTranslations({locale, namespace: 'directory'}); const p = await getTranslations({locale, namespace: 'pages'});
  const place = `${city.city}, ${city.state}`; const title = brand ? t('cityBrandTitle', {brand: brand.name, place}) : t('cityAllTitle', {place});
  const hubTitle = brand ? t('brandTitle', {brand: brand.name}) : t('allTitle');
  const date = datasetGeneratedAt();
  const nearby = nearbyCities(city, brand ? [brand.id] : []);
  const representedBrands = BRANDS.filter(b => stores.some(store => matchesBrands(store, [b.id])));
  const url = (path: string) => SITE_URL + localizedPath(path, locale);
  const jsonLd = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'BreadcrumbList', itemListElement: [
      {'@type': 'ListItem', position: 1, name: p('home'), item: url('/')},
      {'@type': 'ListItem', position: 2, name: hubTitle, item: url(`/${id}`)},
      {'@type': 'ListItem', position: 3, name: place, item: url(`/${id}/${slug}`)},
    ]},
    ...(stores.length ? [{'@type': 'ItemList', name: title, numberOfItems: stores.length, itemListElement: cityOrder(stores).slice(0, 20).map((store, i) => ({'@type': 'ListItem', position: i + 1, item: storeSchema(store)}))}] : []),
  ]};
  const count = stores.length, brandIds = brand ? [brand.id] : [];
  // "Try all brands" only helps where another brand has something.
  const elsewhere = !count && !!brand && resolve('thrift-stores', slug).stores.length > 0;
  const onlyBrand = !brand && representedBrands.length === 1 && !stores.some(store => store.operatorType === 'independent') ? representedBrands[0].name : null;
  return <CityPage
    jsonLd={jsonLd} title={title} city={city} stores={stores} base={id} brandIds={brandIds} brand={brand?.name} listHeading={t('cityResults', {city: city.city})}
    crumbs={[{name: p('home'), href: '/'}, {name: hubTitle, href: `/${id}`}, {name: place}]}
    intro={!count ? (elsewhere ? t('cityEmpty', {city: city.city}) : p('cityEmptyAll', {city: city.city})) : brand ? t('cityBrandIntro', {count, brand: brand.name, radius: city.radiusMiles, city: city.city}) : t('cityAllIntro', {count, radius: city.radiusMiles, city: city.city})}
  >
    {brand && <LocalShops city={city}/>}
    <NearbyCities city={city} cities={nearby} base={id} brandIds={brandIds}>
      <Link href={`/${id}`} className="type-support inline-flex min-h-11 items-center font-medium underline decoration-border underline-offset-4 hover:decoration-current">{t('browseCities')}</Link>
    </NearbyCities>
    <Questions items={[{q: t('coverageLabel'), a: <Coverage city={city} generated={date} note={onlyBrand ? t('singleBrandCoverage', {brand: onlyBrand}) : t('coverageNote')} independent={t('independent')}/>}]}/>
  </CityPage>;
}
