import type {Metadata} from 'next';
import {notFound, permanentRedirect} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {BRANDS, getBrand} from '@/lib/brands';
import {CITIES, getCity, STATES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {mostShowHours, nearbyCities} from '@/lib/city-pages';
import {locateBundledStores} from '@/lib/locate';
import {prerendered} from '@/lib/prerender';
import {pageMetadata, SITE_URL} from '@/lib/seo';
import {cityMapImage, pictureAlt} from '@/lib/city-map-image';
import {localizedPath} from '@/i18n/routing';
import {AreaLinks} from '@/components/city/area-links';
import {CityPicture} from '@/components/city/city-picture';
import {CityPage, LocalShops} from '@/components/city/city-page';
import {MoreStores} from '@/components/city/more-stores';
import {NearbyCities} from '@/components/city/nearby-cities';
import {CITY_ROWS, cityOrder} from '@/components/city/rows';
import {areasOf} from '@/lib/areas';
import {storeSchema} from '@/lib/store-schema';
import {getTown, hasTownPage, nearbyPlaces} from '@/lib/towns';
import type {ScoredStore} from '@/lib/types';

/**
 * English city pages are made with the site. Other languages and the smaller towns (lib/towns.ts) are
 * made on their first visit and kept, so a deploy stays quick. Naming the language matters: one empty
 * list here and Next.js makes none at all.
 */
export function generateStaticParams() {
  return prerendered(CITIES).flatMap(city => {
    const center = cityCentroid(city.slug);
    if (!center) return [];
    const stores = locateBundledStores(center, city.radiusMiles);
    return ['thrift-stores', ...BRANDS.filter(b => b.id !== 'goodwill').map(b => b.id)]
      .filter(id => id === 'thrift-stores' ? stores.length > 0 : stores.some(store => store.brandId === id))
      .map(brand => ({locale: 'en', brand, slug: city.slug}));
  });
}
function resolve(id: string, slug: string, locale: string) {
  const brand = id === 'thrift-stores' ? null : getBrand(id);
  if (id !== 'thrift-stores' && (!brand || id === 'goodwill')) notFound();
  const listed = getCity(slug);
  if (listed) {
    const center = cityCentroid(listed.slug);
    return {brand, city: listed, town: false, stores: center ? locateBundledStores(center, listed.radiusMiles, brand ? [brand.id] : []) : []};
  }
  const town = brand ? undefined : getTown(slug);
  if (!town) notFound();
  // /thrift-stores/saint-louis-mo is /thrift-stores/st-louis-mo.
  if (town.slug !== slug) permanentRedirect(localizedPath(`/${id}/${town.slug}`, locale));
  return {brand, city: town as City, town: true, stores: [...town.stores]};
}
export async function generateMetadata({params}: {params: Promise<{locale: string; brand: string; slug: string}>}): Promise<Metadata> {
  const {locale, brand: id, slug} = await params; setRequestLocale(locale); const {brand, city, town, stores} = resolve(id, slug, locale);
  const t = await getTranslations({locale, namespace: 'directory'}); const place = `${city.city}, ${city.state}`;
  if (town) return pageMetadata(t('cityAllTitle', {place}), t('townIntro', {count: stores.length, place}), `/${id}/${slug}`, hasTownPage(getTown(slug)!), locale);
  const count = stores.length; const hours = mostShowHours(stores);
  const title = !count ? (brand ? t('cityBrandTitle', {brand: brand.name, place}) : t('cityAllTitle', {place}))
    : brand ? t(hours ? 'cityBrandMetaHours' : 'cityBrandMeta', {brand: brand.name, count, place}) : t(hours ? 'cityAllMetaHours' : 'cityAllMeta', {count, place});
  const desc = !stores.length ? t('cityEmptyDescription', {place}) : brand ? t(hours ? 'cityBrandDescriptionHours' : 'cityBrandDescription', {brand: brand.name, count, radius: city.radiusMiles, place}) : t(hours ? 'cityAllDescriptionHours' : 'cityAllDescription', {count, radius: city.radiusMiles, place});
  return pageMetadata(title, desc, `/${id}/${slug}`, stores.length > 0, locale);
}
export default async function DirectoryCity({params}: {params: Promise<{locale: string; brand: string; slug: string}>}) {
  const {locale, brand: id, slug} = await params; setRequestLocale(locale); const {brand, city, town, stores} = resolve(id, slug, locale);
  const t = await getTranslations({locale, namespace: 'directory'}); const p = await getTranslations({locale, namespace: 'pages'});
  const place = `${city.city}, ${city.state}`; const title = brand ? t('cityBrandTitle', {brand: brand.name, place}) : t('cityAllTitle', {place});
  const hubTitle = brand ? t('brandTitle', {brand: brand.name}) : t('allTitle');
  const nearby = brand ? nearbyCities(city, [brand.id]) : nearbyPlaces(city);
  const url = (path: string) => SITE_URL + localizedPath(path, locale);
  const state = brand ? undefined : STATES.find(({code}) => code === city.state);
  const picture = brand ? undefined : cityMapImage(slug);
  const crumbs = [
    {name: p('home'), href: '/'}, {name: hubTitle, href: `/${id}`},
    ...(state ? [{name: state.name, href: `/${id}/state/${state.slug}`}] : []),
    {name: place, href: `/${id}/${slug}`},
  ];
  const jsonLd = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'BreadcrumbList', itemListElement: crumbs.map(({name, href}, i) => ({'@type': 'ListItem', position: i + 1, name, item: url(href)}))},
    ...(stores.length ? [{'@type': 'ItemList', name: title, numberOfItems: stores.length, itemListElement: cityOrder(stores).slice(0, 20).map((store, i) => ({'@type': 'ListItem', position: i + 1, item: storeSchema(store)}))}] : []),
    ...(picture ? [{'@type': 'ImageObject', contentUrl: SITE_URL + picture.src, width: picture.width, height: picture.height, representativeOfPage: true, caption: p('pictureAlt', pictureAlt(picture, city.city, locale)), creditText: 'Thriftly, OpenStreetMap', creator: {'@type': 'Organization', name: 'Thriftly', url: SITE_URL}}] : []),
  ]};
  const count = stores.length, brandIds = brand ? [brand.id] : [];
  // "Try all brands" only helps where another brand has something.
  const elsewhere = !count && !!brand && resolve('thrift-stores', slug, locale).stores.length > 0;
  // The list stops at its best stores. The rest of the city follows as plain links.
  const shown = new Set(cityOrder(stores).slice(0, CITY_ROWS).map(store => store.id));
  const rest: readonly ScoredStore[] = brand ? [] : (getTown(slug)?.stores ?? []).filter(store => !shown.has(store.id));
  return <CityPage
    jsonLd={jsonLd} title={title} city={city} stores={stores} base={id} brandIds={brandIds} brand={brand?.name} tabs={!town} listHeading={t('cityResults', {city: city.city})}
    crumbs={crumbs.map((crumb, i) => i === crumbs.length - 1 ? {name: crumb.name} : crumb)}
    intro={town ? t('townIntro', {count, place}) : !count ? (elsewhere ? t('cityEmpty', {city: city.city}) : p('cityEmptyAll', {city: city.city})) : brand ? t('cityBrandIntro', {count, brand: brand.name, radius: city.radiusMiles, city: city.city}) : t('cityAllIntro', {count, radius: city.radiusMiles, city: city.city})}
  >
    {!brand && <AreaLinks areas={getTown(slug) ? areasOf(getTown(slug)!) : []} city={city.city}/>}
    <MoreStores stores={rest} place={city.city}/>
    {brand && <LocalShops city={city}/>}
    {picture && <CityPicture picture={picture} city={city.city}/>}
    <NearbyCities city={city} cities={nearby} base={id} brandIds={brandIds}>
      <Link href={state ? `/${id}/state/${state.slug}` : `/${id}`} className="type-support inline-flex min-h-11 items-center font-medium underline decoration-border underline-offset-4 hover:decoration-current">{state ? t('allIn', {place: state.name}) : t('browseCities')}</Link>
    </NearbyCities>
  </CityPage>;
}
