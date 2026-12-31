import {getBrand, storeBrandId} from '@/lib/brands';
import {parseHours} from '@/lib/hours';
import {safeWebsiteUrl} from '@/lib/format';
import {tidyPlace} from '@/lib/store-name';
import {SITE_URL} from '@/lib/seo';
import {allBundledStores} from '@/lib/locate';
import {hasStorePage, storeSlug} from '@/lib/store-link';
import {toStateAbbr} from '@/lib/us-states';
import type {ListedStore} from '@/lib/enriched-store';
import type {ScoredStore} from '@/lib/types';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const clock = (minutes: number) => minutes === 1440 ? '23:59' : `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Google asks for the country code. */
const phoneNumber = (phone: string) => { const digits = phone.replace(/\D/g, ''); return digits.length === 10 ? `+1${digits}` : digits.length === 11 && digits[0] === '1' ? `+${digits}` : phone; };

let websiteUses: Map<string, number> | null = null;
/** A chain's home page is on every one of its stores. Only a page about one store is the "same as" that store. */
function ownWebsite(website: string): boolean {
  if (!websiteUses) {
    websiteUses = new Map();
    for (const store of allBundledStores()) { const url = safeWebsiteUrl(store.website); if (url) websiteUses.set(url, (websiteUses.get(url) ?? 0) + 1); }
  }
  return (websiteUses.get(website) ?? 0) <= 1;
}

/**
 * schema.org Store for a listing. `url` is the store's page on this site when it has one,
 * so city lists and store pages describe the same thing. The store's own page elsewhere is `sameAs`.
 * Closed days are stated with equal times, Google's way to tell "closed" from "not known".
 * Only facts the page also shows, and never a rating. */
export function storeSchema(store: ScoredStore, name = store.name) {
  // A closed store keeps no hours, and one that is gone has no phone to call or site to visit.
  const gone = store.closure === 'permanent', week = store.closure ? null : parseHours(store.openingHours);
  const groups = new Map<string, {opens: string; closes: string; dayOfWeek: string[]}>();
  week?.forEach((intervals, day) => (intervals.length ? intervals : [[0, 0] as const]).forEach(([start, end]) => {
    const key = `${start}-${end}`;
    const group = groups.get(key) ?? {opens: clock(start), closes: clock(end), dayOfWeek: []};
    group.dayOfWeek.push(DAY_NAMES[day]);
    groups.set(key, group);
  }));
  const website = gone ? null : safeWebsiteUrl(store.website), brandId = storeBrandId(store), brand = brandId ? getBrand(brandId) : undefined;
  const url = store.closure || hasStorePage(store) ? `${SITE_URL}/stores/${storeSlug(store)}` : null, postalCode = store.sourceTags?.['addr:postcode'];
  return {
    '@type': 'Store',
    ...(url ? {'@id': `${url}#store`, url} : {}),
    identifier: store.id,
    name,
    address: {'@type': 'PostalAddress', streetAddress: tidyPlace(store.street) || undefined, addressLocality: tidyPlace(store.locality) || undefined, addressRegion: store.region, ...(postalCode ? {postalCode} : {}), addressCountry: 'US'},
    geo: {'@type': 'GeoCoordinates', latitude: store.location.lat, longitude: store.location.lon},
    ...(brand ? {brand: {'@type': 'Brand', name: brand.name}} : {}),
    ...(store.phone && !gone ? {telephone: phoneNumber(store.phone)} : {}),
    ...(website && ownWebsite(website) ? {sameAs: [website]} : {}),
    ...(groups.size ? {openingHoursSpecification: [...groups.values()].map(group => ({'@type': 'OpeningHoursSpecification', ...group}))} : {}),
  };
}

const ACCESS: Record<string, string> = {has_wheelchair_accessible_entrance: 'Wheelchair accessible entrance', has_wheelchair_accessible_parking: 'Wheelchair accessible parking'};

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
  const access = gone ? [] : Object.values(store.attributes ?? {}).flat().filter(name => name in ACCESS).map(name => ({'@type': 'LocationFeatureSpecification', name: ACCESS[name], value: true}));
  return {
    '@type': 'Store', '@id': `${page.url}#store`, url: page.url, name: page.name, description: page.description,
    address: {'@type': 'PostalAddress', streetAddress: store.street, addressLocality: store.city, addressRegion: toStateAbbr(store.region) ?? store.region, postalCode: store.zip, addressCountry: 'US'},
    geo: {'@type': 'GeoCoordinates', latitude: store.location.lat, longitude: store.location.lon},
    ...(store.phone && !gone ? {telephone: phoneNumber(store.phone)} : {}),
    ...(website ? {sameAs: [website]} : {}),
    ...(access.length ? {amenityFeature: access} : {}),
    ...(page.image ? {image: page.image} : {}),
    ...(listedHours.length ? {openingHoursSpecification: listedHours} : {}),
  };
}
