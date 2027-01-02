import {slugPart} from '@/lib/cities';
import {haversineMiles} from '@/lib/distance';
import {isThrift} from '@/lib/store-kind';
import {areaPlace} from '@/lib/store-name';
import {byScore} from '@/lib/score-view';
import {getTown, townOf, type Town} from '@/lib/towns';
import {allBundledStores} from '@/lib/locate';
import type {ScoredStore} from '@/lib/types';

/**
 * A neighborhood of a bigger city with enough stores to choose from. `slug` is the end of its
 * address, /thrift-stores/brooklyn-ny/williamsburg, and `place` its name: "Williamsburg, Brooklyn".
 */
export interface Area extends Omit<Town, 'slug'> { slug: string; name: string; place: string; town: Town }

/** Fewer stores are a line on the city's page, and in a smaller town the town's page says it all. */
export const AREA_STORES = 3, AREA_TOWN_STORES = 20;

const cache = new Map<string, Area[]>();
/** The neighborhoods of a town that have a page, the most stores first. */
export function areasOf(town: Town): Area[] {
  const known = cache.get(town.slug);
  if (known) return known;
  const groups = Map.groupBy(town.stores.length < AREA_TOWN_STORES ? [] : town.stores.filter(store => store.neighborhood), store => slugPart(store.neighborhood!));
  const areas = [...groups].filter(([slug, stores]) => slug && stores.length >= AREA_STORES && stores.some(isThrift)).map(([slug, stores]): Area => {
    const name = stores[0].neighborhood!, center = {lat: stores.reduce((sum, store) => sum + store.location.lat, 0) / stores.length, lon: stores.reduce((sum, store) => sum + store.location.lon, 0) / stores.length};
    const listed = stores.map(store => ({...store, distanceMiles: haversineMiles(center, store.location)})).sort(byScore);
    return {
      slug: `${town.slug}/${slug}`, name, place: areaPlace(name, town.city), town, city: name, state: town.state, stateName: town.stateName, center, stores: listed,
      radiusMiles: Math.min(10, Math.max(2, Math.ceil(Math.max(...listed.map(store => store.distanceMiles))))),
    };
  }).sort((a, b) => b.stores.length - a.stores.length || a.name.localeCompare(b.name, 'en'));
  cache.set(town.slug, areas);
  return areas;
}

/** By the two parts of its address. */
export const getArea = (town: string, slug: string): Area | undefined => { const place = getTown(town); return place && areasOf(place).find(area => area.slug === `${place.slug}/${slug}`); };
export const areaOfStore = (store: ScoredStore): Area | undefined => {
  const town = store.neighborhood ? townOf(store) : undefined;
  return town && getArea(town.slug, slugPart(store.neighborhood!));
};

let all: Area[] | null = null;
export function listedAreas(): Area[] {
  if (all) return all;
  const towns = new Map<string, Town>();
  for (const store of allBundledStores()) if (store.neighborhood) { const town = townOf(store); if (town) towns.set(town.slug, town); }
  return all = [...towns.values()].flatMap(areasOf);
}
