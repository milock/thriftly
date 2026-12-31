import {BRANDS, matchesBrands} from '@/lib/brands';
import {CITIES, STATES, citiesInState, type City, type StateEntry} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {haversineMiles} from '@/lib/distance';
import {encodeWeek, type HoursGroup} from '@/lib/dot-map';
import {parseHours, type Interval} from '@/lib/hours';
import {allBundledStores, locateBundledStores} from '@/lib/locate';
import {storeHref} from '@/lib/store-link';
import type {LatLng, ScoredStore} from '@/lib/types';
import {toStateAbbr} from '@/lib/us-states';
import type {Place, StatePlaces} from './places';

// What the hub, state and directory pages count and list. Everything comes from the published stores.

/** "thrift-stores" is every store, any other hub is one brand. */
const brandsOf = (hub: string) => hub === 'thrift-stores' ? [] : [hub];
export const stateOf = (store: {region?: string}) => toStateAbbr(store.region);

const once = <T,>(make: (key: string) => T) => { const made = new Map<string, T>(); return (key: string): T => { if (!made.has(key)) made.set(key, make(key)); return made.get(key)!; }; };

export const hubStores = once((hub): readonly ScoredStore[] => allBundledStores().filter(store => matchesBrands(store, brandsOf(hub))));

export type CityStores = {city: City; stores: ScoredStore[]};
/** Every city page of a hub with the stores it lists, in the order of lib/cities.ts: the largest city of a state first. */
export const hubCities = once((hub): CityStores[] => CITIES.flatMap(city => {
  const center = cityCentroid(city.slug);
  const stores = center ? locateBundledStores(center, city.radiusMiles, brandsOf(hub)) : [];
  return stores.length ? [{city, stores}] : [];
}));

/** "MARIETTA", "Hastings  MN" and "Plymouth, IN" as a person would write them. */
export function townName(locality: string | undefined, code: string): string {
  const name = (locality ?? '').replace(new RegExp(`[\\s,]+${code}\\s*$`), '').replace(/\s+/g, ' ').trim();
  return name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, before, letter) => before + letter.toUpperCase()) : name;
}

/** Towns of a state whose stores no city page of that state lists, A to Z. */
export function otherTowns(hub: string, code: string, locale: string): {place: Place; stores: ScoredStore[]}[] {
  const cities = hubCities(hub).filter(({city}) => city.state === code);
  const listed = new Set(cities.flatMap(({stores}) => stores.map(store => store.id)));
  const pages = new Set(cities.map(({city}) => city.city));
  const towns = new Map<string, ScoredStore[]>();
  for (const store of hubStores(hub)) {
    if (stateOf(store) !== code || listed.has(store.id)) continue;
    const town = townName(store.locality, code);
    // A store on the far side of a listed city goes by its street, so the city is not there twice.
    const name = pages.has(town) && store.street ? `${town}, ${store.street}` : town;
    if (name) towns.set(name, [...towns.get(name) ?? [], store]);
  }
  const middle = (stores: ScoredStore[], axis: 'lat' | 'lon') => Math.round(stores.reduce((sum, store) => sum + store.location[axis], 0) / stores.length * 100) / 100;
  return [...towns].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([name, stores]) => {
    const page = stores.length === 1 ? storeHref(stores[0], locale) : null;
    return {stores, place: [name, stores.length, page ?? [middle(stores, 'lat'), middle(stores, 'lon')]]};
  });
}

/** Every state a hub has something for, A to Z, with its cities and then its other towns. */
export function hubStates(hub: string, locale: string): StatePlaces[] {
  const stores = hubStores(hub), cities = hubCities(hub);
  return STATES.flatMap(({code, name, slug}) => {
    const places: Place[] = [
      ...cities.filter(({city}) => city.state === code).map(({city, stores}): Place => [city.city, stores.length]),
      ...otherTowns(hub, code, locale).map(({place}) => place),
    ];
    return places.length ? [{code, name, slug, count: stores.filter(store => stateOf(store) === code).length, places}] : [];
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** States the stores are in. The District of Columbia is not one. */
export const statesCovered = (stores: readonly ScoredStore[]) => new Set(stores.map(stateOf).filter(code => code && code !== 'DC')).size;

const APART_MILES = 40;
/** The largest city of its state (lib/cities.ts lists it first), except where that city is itself in New York's metro area. */
const leadsMetro = ({city}: CityStores) => city.slug !== 'newark-nj' && city.city === citiesInState(city.state)[0]?.city;
/** The cities with the most stores, one for each metro area, named after its largest city. */
export function topCities(hub: string, limit: number): CityStores[] {
  const cities = hubCities(hub), at = ({city}: CityStores) => cityCentroid(city.slug)!;
  const top: CityStores[] = [];
  for (const most of [...cities].sort((a, b) => b.stores.length - a.stores.length)) {
    if (top.length === limit) break;
    // Tempe can list a store or two more than Phoenix, and Arlington as many as Washington, but the big city is the name people look for.
    const close = cities.filter(other => haversineMiles(at(other), at(most)) <= 20 && other.stores.length >= most.stores.length * 0.6);
    const main = close.find(leadsMetro) ?? close.find(other => other.city.state === most.city.state) ?? most;
    if (!top.some(other => haversineMiles(at(other), at(main)) < APART_MILES)) top.push(main);
  }
  return top.sort((a, b) => b.stores.length - a.stores.length);
}

/** States with a store within an hour or so of one in this state, the closest first. */
export function nearbyStates(hub: string, state: StateEntry, limit = 6): {state: StateEntry; count: number}[] {
  const stores = hubStores(hub), mine = stores.filter(store => stateOf(store) === state.code);
  const from = mine.length ? mine.map(store => store.location) : citiesInState(state.code).flatMap(city => cityCentroid(city.slug) ?? []);
  return STATES.flatMap(other => {
    if (other.code === state.code) return [];
    const theirs = stores.filter(store => stateOf(store) === other.code);
    const miles = Math.min(Infinity, ...theirs.map(store => Math.min(...from.map(point => haversineMiles(point, store.location)))));
    return miles <= 75 ? [{state: other, count: theirs.length, miles}] : [];
  }).sort((a, b) => a.miles - b.miles).slice(0, limit);
}

/** Weekly hours of several groups of stores, each distinct week written once. */
export type SharedHours = {zones: string[]; groups: HoursGroup[]};
export function sharedHours(sets: readonly (readonly ScoredStore[])[]): {hours: SharedHours; counts: [group: number, count: number][][]} {
  const zones: string[] = [], groups: HoursGroup[] = [], index = new Map<string, number>();
  const counts = sets.map(stores => {
    const tally = new Map<number, number>();
    for (const {openingHours, timezone} of stores) {
      const parsed = timezone ? parseHours(openingHours) : null, week = parsed && encodeWeek(parsed);
      if (!week) continue;
      const key = `${timezone} ${week}`;
      if (!index.has(key)) {
        if (!zones.includes(timezone!)) zones.push(timezone!);
        index.set(key, groups.push({zone: zones.indexOf(timezone!), week, count: 0, d: ''}) - 1);
      }
      const group = index.get(key)!;
      tally.set(group, (tally.get(group) ?? 0) + 1);
    }
    return [...tally];
  });
  return {hours: {zones, groups}, counts};
}

export const knownHours = (stores: readonly ScoredStore[]) => stores.filter(store => store.timezone && parseHours(store.openingHours)).length;

export type ChainFacts = {
  total: number;
  /** Stores with weekly hours, and how many of those open on a Sunday. */
  known: number; sunday: number;
  /** The weekday hours more stores keep than any other. */
  weekday?: Interval[];
  outlets: number;
  scopes: string[];
  /** The names over the doors, when a chain uses several. */
  names: [name: string, count: number][];
};
export function chainFacts(hub: string): ChainFacts {
  const stores = hubStores(hub), weeks = stores.map(store => parseHours(store.openingHours)).filter(week => week !== null);
  const tally = (values: string[]) => [...values.reduce((counts, value) => counts.set(value, (counts.get(value) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  const weekday = tally(weeks.map(week => JSON.stringify(week[1])))[0];
  return {
    total: stores.length, known: weeks.length, sunday: weeks.filter(week => week[6].length).length,
    weekday: weekday && JSON.parse(weekday[0]),
    outlets: stores.filter(store => store.facilityType === 'outlet').length,
    scopes: [...new Set(stores.flatMap(store => store.merchandiseScope ?? []))],
    // Only Savers trades under several names. Other operators put branch names in this field.
    names: hub === 'savers' ? tally(stores.map(store => store.name)) : [],
  };
}

/** Shops that belong to no chain. Their city page is a pilot, so there is one (app/[locale]/independent-thrift-stores). */
export const LOCAL_CITY = CITIES.find(city => city.slug === 'san-diego-ca')!;
export const localShops = () => allBundledStores().filter(store => store.operatorType === 'independent');

/** Other hubs with stores in a state, for the way across chains in one place. */
export const chainsIn = (code: string, except?: string) => BRANDS.filter(brand => brand.id !== except).flatMap(brand => {
  const count = hubStores(brand.id).filter(store => stateOf(store) === code).length;
  return count ? [{brand, count}] : [];
});

/**
 * Cities to name on a map: each one at least so many miles from every city named before it.
 * Long Beach beside Los Angeles would be printed over empty ground, next to nobody's stores.
 */
export function apart(cities: readonly CityStores[], miles: number, named: readonly CityStores[] = []): CityStores[] {
  const at = ({city}: CityStores) => cityCentroid(city.slug)!, kept: CityStores[] = [];
  for (const next of cities) if ([...named, ...kept].every(other => haversineMiles(at(other), at(next)) >= miles)) kept.push(next);
  return kept;
}
/** Corner to corner of the ground these places cover. */
export function milesAcross(places: readonly LatLng[]): number {
  const lats = places.map(p => p.lat), lons = places.map(p => p.lon);
  return haversineMiles({lat: Math.min(...lats), lon: Math.min(...lons)}, {lat: Math.max(...lats), lon: Math.max(...lons)});
}
/** Where a city stands in its state's list, which puts the largest first. */
export const cityRank = ({city}: CityStores) => citiesInState(city.state).findIndex(({slug}) => slug === city.slug);
