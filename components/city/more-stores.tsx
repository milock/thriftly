import {useLocale, useTranslations} from 'next-intl';
import {Fold} from '@/components/directory/parts';
import {COLUMNS} from '@/components/directory/styles';
import {storeHref, storeLabel} from '@/lib/store-link';
import {cn} from '@/lib/utils';
import type {ScoredStore} from '@/lib/types';

/**
 * Stores as plain links, A to Z: name first, then the street or the town. For the long tail that
 * a page has no room to show in full, so that every store page can still be reached by reading.
 */
export function StoreLinks({stores, className}: {stores: readonly {store: ScoredStore; note?: string}[]; className?: string}) {
  const locale = useLocale();
  return (
    <ul className={cn(COLUMNS, className)}>
      {stores.map(({store, note}) => {
        const href = storeHref(store, locale), name = <bdi>{storeLabel(store)}</bdi>;
        return (
          <li key={store.id} className="group relative min-h-11 break-inside-avoid py-1.5 leading-snug active:bg-track">
            {href ? <a href={href} className="underline-offset-4 after:absolute after:inset-0 group-hover:underline">{name}</a> : name}
            {note && <span className="type-support block text-muted-foreground"><bdi>{note}</bdi></span>}
          </li>
        );
      })}
    </ul>
  );
}

/** The stores of a big city that its list leaves out. */
export function MoreStores({stores, place}: {stores: readonly ScoredStore[]; place: string}) {
  const t = useTranslations('directory');
  if (!stores.length) return null;
  const sorted = [...stores].sort((a, b) => storeLabel(a).localeCompare(storeLabel(b), 'en') || (a.street ?? '').localeCompare(b.street ?? '', 'en', {numeric: true}));
  return <Fold title={t('moreIn', {count: stores.length, place})}><StoreLinks stores={sorted.map(store => ({store, note: store.street}))}/></Fold>;
}
