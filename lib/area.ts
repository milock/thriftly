import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {haversineMiles} from '@/lib/distance';
import {CATCHMENT_RADIUS_MILES} from '@/lib/reference-ranges';
import type {LatLng} from '@/lib/types';

/** Latitude, longitude, points from 0 to 100, and people. From scripts/build-tract-areas.mjs. */
export type Tract = [lat: number, lon: number, points: number, people: number];

/**
 * What people near a store may donate, 0 to 100: home values, household income, college degrees
 * and rents within three miles, the first Thrift score. More people and closer ones count for more.
 * Where no tract is that close, such as in the country, the closest within 30 miles stands in.
 */
export function areaFinder(tracts: readonly Tract[]): (place: LatLng) => number | null {
  const cells = new Map<string, Tract[]>(), cell = (lat: number, lon: number) => `${Math.floor(lat * 2)},${Math.floor(lon * 2)}`;
  for (const tract of tracts) { const key = cell(tract[0], tract[1]); if (cells.has(key)) cells.get(key)!.push(tract); else cells.set(key, [tract]); }
  return ({lat, lon}) => {
    const around = [-0.5, 0, 0.5].flatMap(y => [-0.5, 0, 0.5].flatMap(x => cells.get(cell(lat + y, lon + x)) ?? []))
      .map(tract => ({points: tract[2], people: tract[3], miles: haversineMiles({lat, lon}, {lat: tract[0], lon: tract[1]})}));
    const near = around.filter(({miles}) => miles <= CATCHMENT_RADIUS_MILES);
    if (!near.length) {
      const closest = around.reduce<(typeof around)[number] | null>((best, tract) => !best || tract.miles < best.miles ? tract : best, null);
      return closest && closest.miles <= 30 ? closest.points : null;
    }
    const weigh = near.map(({people, miles}) => people / (miles + 0.5)), total = weigh.reduce((sum, value) => sum + value, 0);
    return near.reduce((sum, {points}, i) => sum + points * weigh[i], 0) / total;
  };
}

/** For scripts only: reads the whole country's tracts from disk. */
export const areaOf = () => areaFinder(JSON.parse(readFileSync(join(process.cwd(), 'data/tract-areas.json'), 'utf8')) as Tract[]);
