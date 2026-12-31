// Safe for client components: compact place data and the matching behind the city finder.

/**
 * One place in a list, kept short because a page can hold hundreds.
 * - `[name, count]` is a city with its own page.
 * - `[name, count, [lat, lon]]` is a town without one, which opens the search there.
 * - `[name, count, "/stores/…"]` is a town whose only store has a page. Already localized.
 */
export type Place = [name: string, count: number, to?: [lat: number, lon: number] | string];
export type StatePlaces = {code: string; name: string; slug: string; count: number; places: Place[]};

/** The same address lib/cities.ts builds, without sending its whole list to the browser. */
export function citySlug(name: string, code: string): string {
  return `${name.toLowerCase().replace(/[.']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}-${code.toLowerCase()}`;
}

/** Where a place leads. `hub` is "goodwill", "savers" or "thrift-stores". Store pages need a full load, so they are marked. */
export function placeHref([name, , to]: Place, code: string, hub: string): {href: string; store: boolean} {
  if (typeof to === 'string') return {href: to, store: true};
  if (!to) return {href: `/${hub}/${citySlug(name, code)}`, store: false};
  const query = new URLSearchParams({lat: String(to[0]), lon: String(to[1]), radius: '15', sort: 'distance', label: `${name}, ${code}`});
  if (hub !== 'thrift-stores') query.set('brands', hub);
  return {href: `/search?${query}`, store: false};
}

const SAME: Record<string, string> = {saint: 'st', ft: 'fort', mt: 'mount'};
const SHORT: Record<string, string> = {la: 'los angeles', nyc: 'new york', sf: 'san francisco', philly: 'philadelphia', vegas: 'las vegas'};
const words = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f.'’]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(word => SAME[word] ?? word);

export type Match = {state: StatePlaces; place?: Place};

/** Every word typed has to start a word of the place or its state, so "portland or" and "st pet" both work. */
export function findPlaces(states: readonly StatePlaces[], query: string): Match[] {
  const typed = words(query);
  if (!typed.length) return [];
  const short = SHORT[typed.join(' ')], phrase = typed.join(' ');
  const found: (Match & {rank: number})[] = [];
  for (const state of states) {
    const stateWords = words(state.name), code = state.code.toLowerCase();
    if (phrase === code || stateWords.join(' ').startsWith(phrase)) found.push({state, rank: 1});
    for (const place of state.places) {
      const own = words(place[0]), name = own.join(' ');
      if (name === short) { found.push({state, place, rank: 0}); continue; }
      if (!typed.every(word => own.some(w => w.startsWith(word)) || stateWords.some(w => w.startsWith(word)) || word === code)) continue;
      found.push({state, place, rank: name === phrase ? 0 : name.startsWith(phrase) ? 2 : own.some(w => w.startsWith(typed[0])) ? 3 : 4});
    }
  }
  return found.sort((a, b) => a.rank - b.rank || (b.place?.[1] ?? 0) - (a.place?.[1] ?? 0)).map(({state, place}) => ({state, place}));
}

/** The number beside a state. One with no store inside, such as the District of Columbia, shows what its cities can reach. */
export function stateCount({count, places}: StatePlaces): {count: number; near: boolean} {
  return count ? {count, near: false} : {count: Math.max(0, ...places.map(place => place[1])), near: true};
}
