import {useLocale, useTranslations} from 'next-intl';
import type {ReactNode} from 'react';
import {Link} from '@/i18n/navigation';
import type {City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {formatCount, formatDistance} from '@/lib/format';
import {locateBundledStores} from '@/lib/locate';

/** The closest other city pages, with what a visitor would find there and how far it is. */
export function NearbyCities({city, cities, base, brandIds, children}: {city: City; cities: City[]; base: string; brandIds: readonly string[]; children?: ReactNode}) {
  const t = useTranslations('directory');
  const ui = useTranslations('ui');
  const locale = useLocale();
  const center = cityCentroid(city.slug);
  if (!center || !cities.length) return children ? <div className="section-gap">{children}</div> : null;
  return (
    <section className="section-gap">
      <h2 className="type-section">{t('nearbyCities')}</h2>
      <ul className="mt-3 grid gap-x-8 border-t border-border min-[26rem]:grid-cols-2 lg:grid-cols-4">
        {cities.map(other => {
          const at = cityCentroid(other.slug)!, n = locateBundledStores(at, other.radiusMiles, brandIds).length;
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
