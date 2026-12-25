import {CITIES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {locateBundledStores} from '@/lib/locate';
import type {Store} from '@/lib/types';

/** A title may promise hours only when most of the stores on the page show them. */
export function mostShowHours(stores: readonly Pick<Store, 'openingHours'>[]): boolean {
  return stores.length > 0 && stores.filter(store => store.openingHours).length >= stores.length / 2;
}

const NEARBY_MILES = 150;
/** The closest other city pages that have stores to show, across state lines. */
export function nearbyCities(city: City, brandIds: readonly string[] = [], limit = 8): City[] {
  const center = cityCentroid(city.slug);
  if (!center) return [];
  const candidates = CITIES.flatMap(other => {
    const point = other.slug === city.slug ? null : cityCentroid(other.slug);
    const miles = point ? haversineMiles(center, point) : Infinity;
    return point && miles <= NEARBY_MILES ? [{other, point, miles}] : [];
  }).sort((a, b) => a.miles - b.miles);
  const found: City[] = [];
  for (const {other, point} of candidates) {
    if (found.length === limit) break;
    if (locateBundledStores(point, other.radiusMiles, brandIds).length) found.push(other);
  }
  return found;
}
