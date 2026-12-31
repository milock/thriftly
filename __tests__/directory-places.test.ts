import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {parse, TYPE, type MessageFormatElement} from '@formatjs/icu-messageformat-parser';
import {apart, hubCities, hubStates, hubStores, otherTowns, stateOf, topCities, townName} from '@/components/directory/data';
import {citySlug, findPlaces, placeHref, stateCount, type StatePlaces} from '@/components/directory/places';
import {locales} from '@/i18n/routing';
import {BRANDS} from '@/lib/brands';
import {CITIES, STATES} from '@/lib/cities';

const HUBS = ['thrift-stores', ...BRANDS.map(brand => brand.id)];
const names = (states: readonly StatePlaces[], query: string) => findPlaces(states, query).map(({state, place}) => place ? `${place[0]}, ${state.code}` : state.name);

describe('place addresses', () => {
  it('builds the same slug as lib/cities.ts for every city', () => {
    for (const city of CITIES) expect(citySlug(city.city, city.state)).toBe(city.slug);
  });
  it('opens a city page, a store page or a search near the town', () => {
    expect(placeHref(['St. Louis', 4], 'MO', 'savers')).toEqual({href: '/savers/st-louis-mo', store: false});
    expect(placeHref(['Alpine', 1, '/es/stores/x'], 'CA', 'goodwill')).toEqual({href: '/es/stores/x', store: true});
    const {href, store} = placeHref(['Alpine', 2, [32.84, -116.77]], 'CA', 'goodwill');
    const query = new URL(href, 'https://x.test').searchParams;
    expect([store, query.get('lat'), query.get('lon'), query.get('label'), query.get('brands')]).toEqual([false, '32.84', '-116.77', 'Alpine, CA', 'goodwill']);
    expect(placeHref(['Alpine', 2, [1, 2]], 'CA', 'thrift-stores').href).not.toContain('brands');
  });
});

describe('finding a place by typing', () => {
  const states = hubStates('goodwill', 'en');
  it('puts the exact name first and the place with more stores before the smaller one', () => {
    expect(names(states, 'portland').slice(0, 2)).toEqual(['Portland, OR', 'Portland, ME']);
    expect(names(states, 'portland me')[0]).toBe('Portland, ME');
  });
  it('ignores case, accents and punctuation, and knows saint, fort and common short names', () => {
    expect(names(states, 'ST PETERSBURG')).toContain('St. Petersburg, FL');
    expect(names(states, 'saint louis')).toContain('St. Louis, MO');
    expect(names(states, 'ft worth')[0]).toBe('Fort Worth, TX');
    expect(names(states, 'la')[0]).toBe('Los Angeles, CA');
    expect(names(states, 'sán diégo')[0]).toBe('San Diego, CA');
  });
  it('finds a state by its name or code, and nothing for nonsense or blanks', () => {
    expect(names(states, 'calif')[0]).toBe('California');
    expect(names(states, 'tx')).toContain('Texas');
    expect(names(states, 'zzzz')).toEqual([]);
    expect(names(states, ' . ')).toEqual([]);
  });
});

describe('hub data', () => {
  it('tidies town names the source writes in other ways', () => {
    expect([townName('MARIETTA', 'GA'), townName('Hastings  MN', 'MN'), townName('Plymouth, IN', 'IN'), townName('Reno', 'NV')]).toEqual(['Marietta', 'Hastings', 'Plymouth', 'Reno']);
  });
  it.each(HUBS)('%s: state counts add up and every store can be reached from its state', hub => {
    const states = hubStates(hub, 'en'), stores = hubStores(hub);
    expect(states.reduce((sum, state) => sum + state.count, 0)).toBe(stores.length);
    for (const {code} of STATES) {
      const listed = new Set([...hubCities(hub).filter(({city}) => city.state === code).flatMap(({stores}) => stores), ...otherTowns(hub, code, 'en').flatMap(({stores}) => stores)].map(store => store.id));
      const missing = stores.filter(store => stateOf(store) === code && !listed.has(store.id) && store.locality);
      expect(missing.map(store => store.id), `${hub} ${code}`).toEqual([]);
    }
  });
  it('says what is near for a state with no store inside', () => {
    const dc = hubStates('goodwill', 'en').find(state => state.code === 'DC')!;
    expect(dc.count).toBe(0);
    expect(stateCount(dc)).toEqual({count: hubCities('goodwill').find(({city}) => city.state === 'DC')!.stores.length, near: true});
  });
  it('leaves a city off the map when a larger one beside it is already named', () => {
    const california = hubCities('goodwill').filter(({city}) => city.state === 'CA');
    const named = apart(california, 30).map(({city}) => city.city);
    expect(named).toEqual(expect.arrayContaining(['Los Angeles', 'San Diego', 'San Jose', 'San Francisco', 'Fresno']));
    for (const close of ['Long Beach', 'Oakland']) expect(named).not.toContain(close);
    expect(apart(california, 0)).toEqual(california);
    expect(apart(california, 30, california.slice(0, 1)).map(({city}) => city.city)).not.toContain('Los Angeles');
  });
  it('names a metro area once, after its largest city', () => {
    const top = topCities('thrift-stores', 12).map(({city}) => city.slug);
    expect(top).toEqual(expect.arrayContaining(['phoenix-az', 'washington-dc', 'new-york-ny']));
    for (const suburb of ['tempe-az', 'arlington-va', 'newark-nj']) expect(top).not.toContain(suburb);
  });
});

function args(ast: MessageFormatElement[]): string[] {
  const found = new Set<string>();
  for (const x of ast) {
    if (x.type !== TYPE.literal && x.type !== TYPE.pound) found.add(x.value);
    if (x.type === TYPE.select || x.type === TYPE.plural) for (const option of Object.values(x.options)) args(option.value).forEach(name => found.add(name));
    if (x.type === TYPE.tag) args(x.children).forEach(name => found.add(name));
  }
  return [...found].sort();
}
it('directory catalogs keep every key and argument in every language', () => {
  const read = (locale: string): Record<string, string> => JSON.parse(readFileSync(`messages/directory/${locale}.json`, 'utf8'));
  const en = read('en');
  for (const locale of locales) {
    const catalog = read(locale);
    expect(Object.keys(catalog).sort(), locale).toEqual(Object.keys(en).sort());
    for (const [key, value] of Object.entries(catalog)) {
      expect(value.trim(), `${locale}:${key}`).not.toBe('');
      expect(args(parse(value)), `${locale}:${key}`).toEqual(args(parse(en[key])));
    }
  }
});
