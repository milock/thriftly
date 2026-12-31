import {useLocale, useTranslations} from 'next-intl';
import type {ReactNode} from 'react';
import {Link} from '@/i18n/navigation';
import {CITIES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {formatCount, formatDistance} from '@/lib/format';
import {locateBundledStores, nearestStore} from '@/lib/locate';
import {cityCenter, type Town} from '@/lib/towns';
import {cn} from '@/lib/utils';

/** For a city with nothing around it: the closest page that lists the nearest store, however far that is. */
function beyond(city: City, brandIds: readonly string[]): City[] {
  const center = cityCenter(city), store = center && nearestStore(center, brandIds);
  if (!store) return [];
  const pages = CITIES.flatMap(other => {
    const at = other.slug === city.slug ? null : cityCentroid(other.slug), miles = at ? haversineMiles(at, store.location) : Infinity;
    return miles <= other.radiusMiles ? [{other, miles}] : [];
  });
  return pages.sort((a, b) => a.miles - b.miles).slice(0, 1).map(page => page.other);
}

/** The closest other city pages, with what a visitor would find there and how far it is. */
export function NearbyCities({city, cities: around, base, brandIds, children}: {city: City; cities: City[]; base: string; brandIds: readonly string[]; children?: ReactNode}) {
  const t = useTranslations('directory');
  const page = useTranslations('pages');
  const ui = useTranslations('ui');
  const locale = useLocale();
  const center = cityCenter(city);
  const cities = around.length ? around : beyond(city, brandIds);
  if (!center || !cities.length) return children ? <div className="section-gap">{children}</div> : null;
  return (
    <section className="section-gap">
      <h2 className="type-section">{around.length ? t('nearbyCities') : page('nearestCity')}</h2>
      <ul className={cn('mt-3 grid gap-x-8 border-t border-border', cities.length > 1 && 'min-[26rem]:grid-cols-2 lg:grid-cols-4')}>
        {cities.map(other => {
          const at = cityCenter(other)!, n = 'stores' in other ? (other as Town).stores.length : locateBundledStores(at, other.radiusMiles, brandIds).length;
          return (
            <li key={other.slug} className="border-b border-border">
              <Link href={`/${base}/${other.slug}`} prefetch={false} className="group/city block py-3">
                <span className="type-row block underline decoration-transparent underline-offset-4 transition-colors group-hover/city:decoration-current"><bdi>{other.city}, {other.state}</bdi></span>
                <span className="type-support tabular block text-muted-foreground">{ui('mapStores', {n, count: formatCount(n, locale)})} · {ui('away', {distance: formatDistance(haversineMiles(center, at), locale)})}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}
