import {describe, expect, it} from 'vitest';
import {AREA_STORES, areaOfStore, areasOf, getArea, listedAreas} from '@/lib/areas';
import {allBundledStores} from '@/lib/locate';
import {packDots, unpackDots} from '@/lib/map-dots';
import {STATES} from '@/lib/cities';
import {isIndexed, storesWithPages} from '@/lib/store-pages';
import {hasTownPage, listedTowns, storesOfSmallTowns, townsInState} from '@/lib/towns';

describe('neighborhood pages', () => {
  const areas = listedAreas();
  it('have enough stores, all of them in that neighborhood and town', () => {
    for (const area of areas) {
      expect(area.stores.length, area.slug).toBeGreaterThanOrEqual(AREA_STORES);
      expect(area.stores.every(store => store.neighborhood === area.name || areaOfStore(store)?.slug === area.slug), area.slug).toBe(true);
    }
  });
  it('have addresses of their own, under their town', () => {
    expect(new Set(areas.map(area => area.slug)).size).toBe(areas.length);
    for (const area of areas) {
      const [town, name] = area.slug.split('/');
      expect(area.slug).toMatch(/^[a-z0-9-]+\/[a-z0-9-]+$/);
      expect(area.town.slug).toBe(town);
      expect(getArea(town, name)?.slug).toBe(area.slug);
    }
  });
  it('exist only in towns that have pages', () => {
    const towns = new Set(listedTowns().map(town => town.slug));
    for (const town of listedTowns()) for (const area of areasOf(town)) expect(towns.has(area.town.slug)).toBe(true);
  });
});

describe('the stores of a state as one text', () => {
  it('come back where they were, with the best score last', () => {
    const stores = allBundledStores().slice(0, 300), back = unpackDots(packDots(stores));
    expect(back).toHaveLength(stores.length);
    const scores = back.map(({score}) => score ?? -1);
    expect(scores).toEqual(scores.toSorted((a, b) => a - b));
    for (const {location} of stores) expect(back.some(({at}) => Math.abs(at.lat - location.lat) < 1e-4 && Math.abs(at.lon - location.lon) < 1e-4)).toBe(true);
    expect(unpackDots('')).toEqual([]);
  });
});

it('links every store Google may list from the page of its town or its state', () => {
  const linked = new Set(STATES.flatMap(({code}) => [...townsInState(code).filter(hasTownPage).flatMap(town => town.stores), ...storesOfSmallTowns(code).map(({store}) => store)]).map(store => store.id));
  expect(storesWithPages().filter(isIndexed).filter(store => !linked.has(store.id)).map(store => store.id)).toEqual([]);
});
