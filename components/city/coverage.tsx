import {useLocale, useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import type {City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';

/** Where the list comes from, how old it is and what it leaves out. Last on the page. */
export function Coverage({city, generated, note, independent}: {city: City; generated: string | null; note?: string; independent: string}) {
  const t = useTranslations('pages');
  const d = useTranslations('directory');
  const l = useTranslations('listing');
  const ui = useTranslations('ui');
  const locale = useLocale();
  const center = cityCentroid(city.slug);
  return <>
    {note && <p>{note}</p>}
    <p>{independent} {l('sourceOnly')}</p>
    {generated && <p><time dateTime={generated}>{d('sourceDate', {date: new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC'}).format(new Date(generated))})}</time></p>}
    <p className="flex flex-wrap gap-x-5 gap-y-1">
      <Link href="/how-we-score" prefetch={false}>{t('scoreHow')}</Link>
      {center && <a href={`https://www.openstreetmap.org/edit#map=15/${center.lat.toFixed(4)}/${center.lon.toFixed(4)}`} target="_blank" rel="noopener noreferrer">{ui('osm')}</a>}
    </p>
  </>;
}
