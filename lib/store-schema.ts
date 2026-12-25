import {parseHours} from '@/lib/hours';
import {safeWebsiteUrl} from '@/lib/format';
import type {ScoredStore} from '@/lib/types';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const clock = (minutes: number) => minutes === 1440 ? '23:59' : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** schema.org Store for a listing. Only facts the page also shows, and never a rating. */
export function storeSchema(store: ScoredStore, name = store.name) {
  const week = parseHours(store.openingHours);
  const groups = new Map<string, {opens: string; closes: string; dayOfWeek: string[]}>();
  week?.forEach((intervals, day) => intervals.forEach(([start, end]) => {
    const key = `${start}-${end}`;
    const group = groups.get(key) ?? {opens: clock(start), closes: clock(end), dayOfWeek: []};
    group.dayOfWeek.push(DAY_NAMES[day]);
    groups.set(key, group);
  }));
  const website = safeWebsiteUrl(store.website);
  return {
    '@type': 'Store',
    identifier: store.id,
    name,
    address: {'@type': 'PostalAddress', streetAddress: store.street, addressLocality: store.locality, addressRegion: store.region, addressCountry: 'US'},
    geo: {'@type': 'GeoCoordinates', latitude: store.location.lat, longitude: store.location.lon},
    ...(store.phone ? {telephone: store.phone} : {}),
    ...(website ? {url: website} : {}),
    ...(groups.size ? {openingHoursSpecification: [...groups.values()].map(group => ({'@type': 'OpeningHoursSpecification', ...group}))} : {}),
  };
}
