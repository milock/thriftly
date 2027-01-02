import {CITIES, getCity, slugPart, STATES, type City} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {allBundledStores} from '@/lib/locate';
import {byScore} from '@/lib/score-view';
import {isThrift} from '@/lib/store-kind';
import {tidyPlace} from '@/lib/store-name';
import type {LatLng, ScoredStore} from '@/lib/types';
import {toStateAbbr} from '@/lib/us-states';

/**
 * Every town that has a store, so that each store page has a page above it that links to it:
 * a city or town page, or the page of its state when the town has only a store or two.
 *
 * The cities in lib/cities.ts list what is around them. A town lists what is in it, so that
 * two suburbs next to each other do not show the same stores twice.
 */
export interface Town extends City { center: LatLng; stores: readonly ScoredStore[] }

/** A town with fewer stores is a line on its state's page. Its own page still opens, for old links, but stays out of search engines. */
export const TOWN_STORES = 3;

/** "MARIETTA", "Hastings  MN" and "Plymouth, IN" as a person would write them. */
export function townName(locality: string | undefined, code: string): string {
  const name = tidyPlace(locality).replace(new RegExp(`[\\s,]+${code}$`), '');
  return name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, before, letter) => before + letter.toUpperCase()) : name;
}

/** "St. Paul" and "Saint Paul", "Ft Worth" and "Fort Worth" are one town each. */
const keyOf = (slug: string) => slug.replace(/^saint-/, 'st-').replace(/^ft-/, 'fort-').replace(/^mt-/, 'mount-');

const middle = (stores: readonly ScoredStore[]): LatLng => ({
  lat: stores.reduce((sum, store) => sum + store.location.lat, 0) / stores.length,
  lon: stores.reduce((sum, store) => sum + store.location.lon, 0) / stores.length,
});

let cache: Map<string, Town> | null = null;
function towns(): Map<string, Town> {
  if (cache) return cache;
  const known = new Map(CITIES.map(city => [keyOf(city.slug), city])), names = new Map(STATES.map(state => [state.code, state.name]));
  const found = new Map<string, {code: string; spellings: Map<string, number>; stores: ScoredStore[]}>();
  for (const store of allBundledStores()) {
    const code = toStateAbbr(store.region), name = code && townName(store.locality, code);
    if (!code || !name || !names.has(code)) continue;
    const key = keyOf(`${slugPart(name)}-${code.toLowerCase()}`);
    const town = found.get(key) ?? {code, spellings: new Map<string, number>(), stores: []};
    town.spellings.set(name, (town.spellings.get(name) ?? 0) + 1);
    town.stores.push(store);
    found.set(key, town);
  }
  return cache = new Map([...found].map(([key, {code, spellings, stores}]) => {
    const city = known.get(key), name = city?.city ?? [...spellings].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    const center = (city && cityCentroid(city.slug)) ?? middle(stores);
    const listed = stores.map(store => ({...store, distanceMiles: haversineMiles(center, store.location)})).sort(byScore);
    // The search a town's page links to has to reach all of it.
    const radiusMiles = city?.radiusMiles ?? Math.min(25, Math.max(5, Math.ceil(Math.max(...listed.map(store => store.distanceMiles)))));
    return [key, {slug: city?.slug ?? `${slugPart(name)}-${code.toLowerCase()}`, city: name, state: code, stateName: names.get(code)!, radiusMiles, center, stores: listed}];
  }));
}

/** Any spelling of the name finds the town. `slug` is the one its page is at. */
export const getTown = (slug: string): Town | undefined => towns().get(keyOf(slug));
export const townOf = (store: Pick<ScoredStore, 'locality' | 'region'>): Town | undefined => {
  const code = toStateAbbr(store.region), name = code && townName(store.locality, code);
  return code && name ? getTown(`${slugPart(name)}-${code.toLowerCase()}`) : undefined;
};
/** Linked, listed and shown to search engines. Its title says thrift stores, so antique stores alone do not make one. */
export const hasTownPage = (town: Pick<Town, 'slug' | 'stores'>): boolean => (town.stores.length >= TOWN_STORES && town.stores.some(isThrift)) || !!getCity(town.slug);
/** The towns of a state, A to Z. */
export const townsInState = (code: string): Town[] => [...towns().values()].filter(town => town.state === code).sort((a, b) => a.city.localeCompare(b.city, 'en'));
/** Towns with a page of their own that lib/cities.ts does not have. */
export const listedTowns = (): Town[] => [...towns().values()].filter(town => hasTownPage(town) && !getCity(town.slug));

/** Stores of a state that no city or town page lists, by town. The state's page does. */
export function storesOfSmallTowns(code: string): {town: string; store: ScoredStore}[] {
  return allBundledStores().filter(store => toStateAbbr(store.region) === code).flatMap(store => {
    const town = townOf(store);
    return town && hasTownPage(town) ? [] : [{town: town?.city ?? '', store}];
  }).sort((a, b) => a.town.localeCompare(b.town, 'en') || a.store.name.localeCompare(b.store.name, 'en'));
}

/** The closest other places with a page, cities and towns alike. */
export function nearbyPlaces(from: City, limit = 8, miles = 60): City[] {
  const center = cityCenter(from);
  if (!center) return [];
  const all: City[] = [...CITIES, ...listedTowns()];
  return all.flatMap(place => {
    const at = place.slug === from.slug ? null : cityCenter(place), away = at ? haversineMiles(center, at) : Infinity;
    return away <= miles ? [{place, away}] : [];
  }).sort((a, b) => a.away - b.away).slice(0, limit).map(({place}) => place);
}

/** The middle of a city on our list, or of a town's stores. */
export const cityCenter = (city: City): LatLng | null => 'center' in city ? (city as Town).center : cityCentroid(city.slug);
