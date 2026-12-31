import {useLocale, useTranslations} from 'next-intl';
import {AreaMap, type MapMarker} from '@/components/dot-map';
import {localizedPath} from '@/i18n/routing';
import {CITIES} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import type {LatLng} from '@/lib/types';
import type {CityRow} from './rows';
import {SmallCityMap} from './small-city-map';

/** A name closer than this to the center or to a larger city would only crowd it. */
const NAME_MILES = 3;

/** Other cities on the same ground, so the numbers have places around them. Never one that would stretch the map. */
function citiesAmong(rows: readonly CityRow[], center: LatLng, slug: string): {slug: string; city: string; at: LatLng}[] {
  const lats = rows.map(row => row.at.lat), lons = rows.map(row => row.at.lon);
  const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lons), Math.max(...lons)];
  const apart = (a: LatLng, b: LatLng) => Math.hypot((a.lat - b.lat) * 69, (a.lon - b.lon) * 57) > NAME_MILES;
  return CITIES.flatMap(({slug: other, city}) => {
    const at = other === slug ? null : cityCentroid(other);
    return at && at.lat > south && at.lat < north && at.lon > west && at.lon < east && apart(at, center) ? [{slug: other, city, at}] : [];
  });
}

/** Up to this many stores, a map fitted to them alone is lopsided. They get the city in the middle instead. */
const FEW = 8;

/** Where the stores are: numbered like the list, each number a link to its row, with distance rings from the center. */
export function CityMap({rows, center, city, slug, base}: {rows: CityRow[]; center: LatLng; city: string; slug: string; base: string}) {
  const t = useTranslations('pages');
  const locale = useLocale();
  const label = t('dotMapLabel', {count: rows.length, city});
  const markers: MapMarker[] = [
    ...rows.map(row => ({
      id: row.id, location: row.at, number: row.number, href: `#store-${row.number}`, hours: row.hours, timezone: row.zone,
      label: `${row.number}. ${[row.name, row.street].filter(Boolean).join(', ')}`,
    })),
    ...citiesAmong(rows, center, slug).map(other => ({id: other.slug, location: other.at, name: other.city, label: other.city, href: localizedPath(`/${base}/${other.slug}`, locale)})),
  ];
  if (rows.length <= FEW) return <SmallCityMap label={label} markers={markers.slice(0, rows.length)} center={center} city={city} />;
  // The width that leaves room for the key and the link below the map on a short screen.
  return <AreaMap label={label} markers={markers} center={center} centerName={city} aspect={1} className="w-full lg:mx-auto lg:max-w-[calc(100dvh-13rem)]" />;
}
