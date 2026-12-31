import {parseHours} from '@/lib/hours';
import {safeWebsiteUrl} from '@/lib/format';
import {toStateAbbr} from '@/lib/us-states';
import type {ListedStore} from '@/lib/enriched-store';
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

/**
 * schema.org Store for a listing from the new database. Hours on holiday days are left
 * out, because they say nothing about an ordinary week. Other closed days are stated with
 * equal times, Google's way to tell "closed" from "not known". Ratings are left out:
 * Google ignores or penalizes star markup for ratings collected on another site.
 */
export function listedStoreSchema(store: ListedStore, page: {name: string; url: string; description: string; holidays: number[]; image?: string}) {
  const week = parseHours(store.openingHours) ?? [];
  const hours = (day: number) => (week[day].length ? week[day] : [[0, 0] as const]).map(([start, end]) => ({'@type': 'OpeningHoursSpecification', dayOfWeek: DAY_NAMES[day], opens: clock(start), closes: clock(end)}));
  const listedHours = store.status === 'temporarily_closed' || store.status === 'closed_forever' ? [] : week.flatMap((_, day) => page.holidays.includes(day) ? [] : hours(day));
  // A shop that is gone has no phone to call or site to visit, and its page shows neither.
  const gone = store.status === 'closed_forever';
  const website = gone ? null : safeWebsiteUrl(store.website);
  return {
    '@type': 'Store', '@id': `${page.url}#store`, url: page.url, name: page.name, description: page.description,
    address: {'@type': 'PostalAddress', streetAddress: store.street, addressLocality: store.city, addressRegion: toStateAbbr(store.region) ?? store.region, postalCode: store.zip, addressCountry: 'US'},
    geo: {'@type': 'GeoCoordinates', latitude: store.location.lat, longitude: store.location.lon},
    ...(store.phone && !gone ? {telephone: store.phone} : {}),
    ...(website ? {sameAs: [website]} : {}),
    ...(page.image ? {image: page.image} : {}),
    ...(listedHours.length ? {openingHoursSpecification: listedHours} : {}),
  };
}
