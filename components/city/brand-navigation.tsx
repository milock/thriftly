import {getLocale, getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {BRANDS, storeBrandId} from '@/lib/brands';
import {cityCentroid} from '@/lib/city-data';
import type {City} from '@/lib/cities';
import {formatCount} from '@/lib/format';
import {locateBundledStores} from '@/lib/locate';

/** Every store in the city, or one brand of them, with the counts. A line of tabs under the title. */
export async function BrandNavigation({city, active}: {city: City; active: string}) {
  const t = await getTranslations('directory'), locale = await getLocale();
  const center = cityCentroid(city.slug);
  const stores = center ? locateBundledStores(center, city.radiusMiles) : [];
  const choices = [
    {id: 'thrift-stores', name: t('allStores'), count: stores.length},
    ...(city.slug === 'san-diego-ca' ? [{id: 'independent-thrift-stores', name: t('independentStores'), count: stores.filter(store => store.operatorType === 'independent').length}] : []),
    ...BRANDS.map(brand => ({id: brand.id, name: brand.name, count: stores.filter(store => storeBrandId(store) === brand.id).length})),
  ].filter(choice => choice.count > 0 || (choice.id === active && choice.id !== 'independent-thrift-stores'));
  // An empty city has nothing to switch between.
  if (!stores.length) return null;
  return (
    <nav aria-label={t('cityBrands', {city: city.city})} className="mt-4 border-b border-border sm:mt-6 max-sm:-mx-4">
      {/* On a phone the line scrolls sideways, and the page's own tab comes first so it is never out of sight. */}
      <ul className="flex gap-x-6 overflow-x-auto [scrollbar-width:none] max-sm:px-4 sm:-mb-px sm:flex-wrap sm:overflow-visible">
        {choices.map(choice => (
          <li key={choice.id} className={choice.id === active ? 'max-sm:-order-1' : undefined}>
            <Link href={`/${choice.id}/${city.slug}`} prefetch={false} aria-current={choice.id === active ? 'page' : undefined}
              className="flex min-h-11 items-center gap-1.5 border-b-2 border-transparent text-[0.9375rem] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:border-foreground aria-[current=page]:font-medium aria-[current=page]:text-foreground">
              {choice.name} <span className="tabular font-normal text-muted-foreground">{formatCount(choice.count, locale)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
