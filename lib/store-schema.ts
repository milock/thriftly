import {getBrand, storeBrandId} from '@/lib/brands';
import {parseHours} from '@/lib/hours';
import {safeWebsiteUrl} from '@/lib/format';
import {shownScore} from '@/lib/score-view';
import {areaPlace, tidyPlace} from '@/lib/store-name';
import {SITE_URL} from '@/lib/seo';
import {allBundledStores} from '@/lib/locate';
import {hasStorePage, storeSlug} from '@/lib/store-link';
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
 * Closed days are stated with equal times, Google's way to tell "closed" from "not known". Days
 * read in a holiday week are left out: they say nothing about an ordinary week.
 * Only facts the page also shows, and never star markup: Google does not allow it for ratings
 * collected on another site or worked out by us. Our own score is a plain property instead. */
export function storeSchema(store: ScoredStore, name = store.name, page: {description?: string; image?: object; access?: string[]} = {}) {
  // A closed store keeps no hours, and one that is gone has no phone to call or site to visit.
  const gone = store.closure === 'permanent', week = store.closure ? null : parseHours(store.openingHours);
  const groups = new Map<string, {opens: string; closes: string; dayOfWeek: string[]}>();
  week?.forEach((intervals, day) => !store.holidays?.includes(day) && (intervals.length ? intervals : [[0, 0] as const]).forEach(([start, end]) => {
    const key = `${start}-${end}`;
    const group = groups.get(key) ?? {opens: clock(start), closes: clock(end), dayOfWeek: []};
    group.dayOfWeek.push(DAY_NAMES[day]);
    groups.set(key, group);
  }));
  const website = gone ? null : safeWebsiteUrl(store.website), brandId = storeBrandId(store), brand = brandId ? getBrand(brandId) : undefined;
  const url = store.closure || hasStorePage(store) ? `${SITE_URL}/stores/${storeSlug(store)}` : null, postalCode = store.zip, score = shownScore(store.score);
  return {
    '@type': 'Store',
    ...(url ? {'@id': `${url}#store`, url} : {}),
    identifier: store.id,
    name,
    ...(store.neighborhood ? {containedInPlace: {'@type': 'Place', name: areaPlace(store.neighborhood, tidyPlace(store.locality))}} : {}),
    ...(score !== null && !gone ? {additionalProperty: {'@type': 'PropertyValue', name: 'Thrift score', value: score, minValue: 0, maxValue: 100, url: `${SITE_URL}/how-we-score`}} : {}),
    ...(page.description ? {description: page.description} : {}),
    ...(page.image ? {image: page.image} : {}),
    address: {'@type': 'PostalAddress', streetAddress: tidyPlace(store.street) || undefined, addressLocality: tidyPlace(store.locality) || undefined, addressRegion: store.region, ...(postalCode ? {postalCode} : {}), addressCountry: 'US'},
    geo: {'@type': 'GeoCoordinates', latitude: store.location.lat, longitude: store.location.lon},
    ...(brand ? {brand: {'@type': 'Brand', name: brand.name}} : {}),
    ...(store.phone && !gone ? {telephone: phoneNumber(store.phone)} : {}),
    ...(website && ownWebsite(website) ? {sameAs: [website]} : {}),
    ...(!gone && page.access?.length ? {amenityFeature: page.access.map(value => ({'@type': 'LocationFeatureSpecification', name: value, value: true}))} : {}),
    ...(groups.size ? {openingHoursSpecification: [...groups.values()].map(group => ({'@type': 'OpeningHoursSpecification', ...group}))} : {}),
  };
}
