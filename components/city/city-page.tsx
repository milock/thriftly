import {ArrowRight} from 'lucide-react';
import {useLocale, useTranslations} from 'next-intl';
import type {ReactNode} from 'react';
import {Link} from '@/i18n/navigation';
import {JsonLd} from '@/components/json-ld';
import {LocalMark} from '@/components/store-page/local-mark';
import {buttonVariants} from '@/components/ui/button';
import {cityCentroid} from '@/lib/city-data';
import type {City} from '@/lib/cities';
import {formatDistance} from '@/lib/format';
import {parseHours} from '@/lib/hours';
import {locateBundledStores, nearestStore} from '@/lib/locate';
import {storeHref} from '@/lib/store-link';
import {cn} from '@/lib/utils';
import type {ScoredStore} from '@/lib/types';
import {BrandNavigation} from './brand-navigation';
import {CityFooter, CityHeader} from './chrome';
import {CityList} from './city-list';
import {CityMap} from './city-map';
import {cityOrder, cityRows, isLocalShop} from './rows';

/**
 * The page every city list shares, whether it shows one brand, every store or the
 * independent shops: title and answer, the brands, the list beside its map, then whatever
 * the route adds below.
 */
export function CityPage({jsonLd, crumbs, title, intro, city, stores, base, brandIds, brand, tabs = true, listHeading, afterList, children}: {
  jsonLd: object;
  /** The last one is this page and has no link. */
  crumbs: {name: string; href?: string}[];
  title: string;
  intro: string;
  city: City;
  stores: ScoredStore[];
  /** First part of the address: "goodwill", "thrift-stores". */
  base: string;
  brandIds: readonly string[];
  /** The name every row would repeat, on a page about one brand. */
  brand?: string;
  tabs?: boolean;
  listHeading: string;
  afterList?: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations('pages');
  const locale = useLocale();
  // Chinese sets no space between sentences.
  const gap = locale.startsWith('zh') ? '' : ' ';
  const center = cityCentroid(city.slug);
  const rows = cityRows(stores, locale);
  const known = stores.filter(store => parseHours(store.openingHours)).length;
  const nearest = !stores.length && center ? nearestStore(center, brandIds) : null;
  const place = `${city.city}, ${city.state}`;
  const search = `/search?${center ? `lat=${center.lat}&lon=${center.lon}&radius=${city.radiusMiles}&` : ''}label=${encodeURIComponent(place)}${brandIds.length ? `&brands=${brandIds.join(',')}` : ''}`;
  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLd} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <nav aria-label={t('breadcrumb')} className="type-support text-muted-foreground">
          <ol className="flex flex-wrap gap-x-2">
            {crumbs.map(({name, href}, i) => (
              <li key={name} className="flex gap-x-2">{i > 0 && <span aria-hidden>/</span>}{href ? <Link href={href} prefetch={false} className="hover:text-foreground hover:underline hover:underline-offset-4">{name}</Link> : <span aria-current="page">{name}</span>}</li>
            ))}
          </ol>
        </nav>
        <div className="mt-3 gap-x-12 gap-y-5 sm:flex sm:items-end sm:justify-between">
          <div>
            <h1 className="type-page">{title}</h1>
            <p className="type-body mt-3 max-w-[62ch] text-balance! text-muted-foreground">
              {intro}{stores.length > 0 && known < stores.length && `${gap}${known ? t('cityHoursSome', {count: known}) : t('cityHoursNone', {count: stores.length})}`}
              {nearest && `${gap}${t('cityNearest', {distance: formatDistance(nearest.distanceMiles, locale), place: [nearest.locality, nearest.region].filter(Boolean).join(', ')})}`}
            </p>
          </div>
          <Link href={search} className={cn(buttonVariants({variant: 'brand'}), rows.length > 3 ? 'max-sm:hidden' : 'max-sm:mt-4')}>{t('streetMap')}<ArrowRight aria-hidden className="rtl:rotate-180" /></Link>
        </div>
        {tabs && <BrandNavigation city={city} active={base} />}
        {rows.length > 0 && center && (
          <CityList rows={rows} city={city.city} brand={brand} search={search} heading={listHeading} map={<CityMap rows={rows} center={center} city={city.city} slug={city.slug} base={base} />}>
            {afterList}
          </CityList>
        )}
        {children}
      </main>
      <CityFooter />
    </div>
  );
}

/** Independent shops on a page about one chain: the chain's visitors may not know they are there. */
export function LocalShops({city}: {city: City}) {
  const t = useTranslations('pages');
  const locale = useLocale();
  const center = cityCentroid(city.slug);
  const shops = center ? cityOrder(locateBundledStores(center, city.radiusMiles).filter(isLocalShop)).slice(0, 4) : [];
  if (!shops.length) return null;
  return (
    <section className="section-gap">
      <h2 className="type-section">{t('localNear', {city: city.city})}</h2>
      <ul className="mt-3 grid gap-x-8 border-t border-border sm:grid-cols-2 lg:grid-cols-4">
        {shops.map(shop => {
          const page = storeHref(shop, locale);
          return (
            <li key={shop.id} className="border-b border-border py-3">
              <h3 className="type-row">{page ? <a data-store-page href={page} className="underline decoration-border underline-offset-4 hover:decoration-current"><bdi>{shop.name}</bdi></a> : <bdi>{shop.name}</bdi>}</h3>
              <p className="type-support text-muted-foreground"><bdi dir="ltr">{shop.street}</bdi> · {t('fromCenter', {distance: formatDistance(shop.distanceMiles, locale)})}</p>
              <LocalMark className="type-support mt-0.5">{t('localShop')}</LocalMark>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
