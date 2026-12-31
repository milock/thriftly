import {haversineMiles} from '@/lib/distance';
import {isOpenNow, parseHours, storeClock, type Week} from '@/lib/hours';
import {holidayHoursLikely} from '@/lib/store-status';
import type {LatLng} from '@/lib/types';

export type Point = [x: number, y: number];

// ---------------------------------------------------------------- the country

/** Drawing units of the country map. Whole numbers are fine enough at any screen size. */
export const COUNTRY = {width: 1960, height: 1240} as const;

/** Albers equal-area conic, in earth radii, y down. An acre is the same size in Maine and Texas. */
function albers(parallels: [number, number], center: LatLng) {
  const rad = Math.PI / 180;
  const [s1, s2] = parallels.map(p => Math.sin(p * rad));
  const n = (s1 + s2) / 2, c = 1 - s1 * s1 + 2 * n * s1;
  const radius = (lat: number) => Math.sqrt(c - 2 * n * Math.sin(lat * rad)) / n;
  const origin = radius(center.lat);
  return ({lat, lon}: LatLng): Point => {
    // Alaska's Aleutians cross the date line.
    const turn = ((lon - center.lon + 540) % 360) - 180;
    const angle = n * turn * rad, r = radius(lat);
    return [r * Math.sin(angle), r * Math.cos(angle) - origin];
  };
}

type Area = {project: (p: LatLng) => Point; scale: number; x: number; y: number};
const LOWER_48: Area = {project: albers([29.5, 45.5], {lat: 38, lon: -96}), scale: 2680, x: 1010, y: 636};
// Insets under the Southwest, where printed maps put them. Alaska is drawn at about a third of its size.
const ALASKA: Area = {project: albers([55, 65], {lat: 62, lon: -152}), scale: 860, x: 170, y: 1115};
const HAWAII: Area = {project: albers([8, 18], {lat: 20.6, lon: -157.2}), scale: 2680, x: 455, y: 1125};

/** The box each inset sits in, in drawing units. */
export const INSETS = [
  {code: 'AK', x: 60, y: 985, width: 270, height: 245},
  {code: 'HI', x: 350, y: 985, width: 270, height: 245},
] as const;

/** Where a store falls on the country map, or null outside the fifty states. */
export function projectCountry(p: LatLng): Point | null {
  const area = p.lat > 50 && p.lon < -129 ? ALASKA
    : p.lat < 23 && p.lon < -154 && p.lon > -161 && p.lat > 18 ? HAWAII
    : p.lat >= 24 && p.lat <= 49.6 && p.lon >= -125 && p.lon <= -66 ? LOWER_48 : null;
  if (!area) return null;
  const [x, y] = area.project(p);
  return [area.x + x * area.scale, area.y + y * area.scale];
}

// ---------------------------------------------------------------- one state or city

const MILES_PER_DEGREE = 69.05;

export type Frame = {
  /** Percent across and down the frame. */
  place: (p: LatLng) => Point;
  milesAcross: number;
};

/**
 * A frame fitted to the places it has to show. North is up and miles are the same length
 * in every direction, which holds well for a city and acceptably for the largest state.
 */
export function fitFrame(points: readonly LatLng[], {aspect = 1, padding = 0.08, minMiles = 4}: {aspect?: number; padding?: number; minMiles?: number} = {}): Frame {
  const lats = points.map(p => p.lat), lons = points.map(p => p.lon);
  const south = Math.min(...lats), north = Math.max(...lats), west = Math.min(...lons), east = Math.max(...lons);
  const lat = points.length ? (south + north) / 2 : 0, lon = points.length ? (west + east) / 2 : 0;
  const perLon = MILES_PER_DEGREE * Math.cos(lat * Math.PI / 180);
  const milesAcross = points.length
    ? Math.max(minMiles, (east - west) * perLon, (north - south) * MILES_PER_DEGREE * aspect) / (1 - 2 * padding)
    : minMiles;
  return {
    milesAcross,
    place: p => [50 + (p.lon - lon) * perLon / milesAcross * 100, 50 - (p.lat - lat) * MILES_PER_DEGREE * aspect / milesAcross * 100],
  };
}

/** The shape of the ground the places cover, width over height, kept between a tall and a wide picture. */
export function naturalAspect(points: readonly LatLng[]): number {
  const {place} = fitFrame(points, {padding: 0});
  const at = points.map(place), xs = at.map(p => p[0]), ys = at.map(p => p[1]);
  const across = Math.max(...xs) - Math.min(...xs), down = Math.max(...ys) - Math.min(...ys);
  return Math.round(Math.min(2.2, Math.max(0.9, across / Math.max(down, 0.001))) * 100) / 100;
}

/** Two or three round distances that fit inside a radius. */
export function ringMiles(radius: number): number[] {
  const step = [1, 2, 5, 10, 25, 50, 100].find(size => radius / size < 4) ?? 100;
  return Array.from({length: Math.floor(radius / step)}, (_, i) => (i + 1) * step);
}

// ---------------------------------------------------------------- keeping dots apart

/**
 * Moves dots that would overlap just far enough apart to be counted. A dense city becomes
 * a cluster instead of one blob. Isolated dots stay exactly where they are. A `fixed` point,
 * such as the mark at a city's center, is kept clear but does not move.
 */
export function spread(points: readonly Point[], gap: number, bounds?: {width: number; height: number; margin?: number}, fixed?: Point): Point[] {
  if (fixed) return settle([fixed, ...points], gap, bounds, true).slice(1);
  return settle(points, gap, bounds, false);
}

function settle(points: readonly Point[], gap: number, bounds: {width: number; height: number; margin?: number} | undefined, firstStays: boolean, rounds = 300): Point[] {
  const at = points.map(([x, y]): Point => [x, y]);
  const cell = (v: number) => Math.floor(v / gap);
  for (let round = 0; round < rounds; round++) {
    const grid = new Map<string, number[]>();
    at.forEach(([x, y], i) => {
      const key = `${cell(x)},${cell(y)}`;
      const bucket = grid.get(key);
      if (bucket) bucket.push(i); else grid.set(key, [i]);
    });
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      for (let cx = cell(at[i][0]) - 1, endX = cx + 2; cx <= endX; cx++) for (let cy = cell(at[i][1]) - 1, endY = cy + 2; cy <= endY; cy++) {
        for (const j of grid.get(`${cx},${cy}`) ?? []) {
          if (j <= i) continue;
          let dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1], d = Math.hypot(dx, dy);
          if (d >= gap - 0.01) continue;
          // Two shops in one mall share a point. The golden angle parts them the same way in every build.
          if (d < 1e-6) { dx = Math.cos(j * 2.39996); dy = Math.sin(j * 2.39996); d = 1; }
          const push = (gap - Math.min(d, Math.hypot(at[j][0] - at[i][0], at[j][1] - at[i][1]))) / 2 / d;
          const [mine, theirs] = firstStays && i === 0 ? [0, 2] : [1, 1];
          at[i][0] -= dx * push * mine; at[i][1] -= dy * push * mine;
          at[j][0] += dx * push * theirs; at[j][1] += dy * push * theirs;
          moved = true;
        }
      }
    }
    if (bounds) {
      const m = bounds.margin ?? 0;
      for (const p of at) {
        p[0] = Math.min(bounds.width - m, Math.max(m, p[0]));
        p[1] = Math.min(bounds.height - m, Math.max(m, p[1]));
      }
    }
    if (!moved) break;
  }
  return at;
}

/**
 * Many dots as one path: a zero-length line for each, which round caps turn into a circle.
 * Each step is measured from the dot before it, a third smaller than absolute positions
 * once compressed.
 */
export function dotPath(points: readonly Point[]): string {
  let px = 0, py = 0;
  return points.map(([x, y]): Point => [Math.round(x), Math.round(y)]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([x, y]) => {
    const dx = x - px, dy = y - py;
    [px, py] = [x, y];
    return `m${dx}${dy < 0 ? '' : ' '}${dy}h0`;
  }).join('');
}

// ---------------------------------------------------------------- open now

const QUARTER = 15;
const base36 = (minutes: number) => (minutes / QUARTER).toString(36).padStart(2, '0');

/**
 * A week as short text: "Mo-Sa 10:00-20:00; Su 10:00-18:00" is "61428 11420". Each part is
 * a number of days in a row from Monday, then two base-36 digits for every opening and
 * closing time, counted in quarter hours. A closed day has no times. Null for hours that
 * do not fall on a quarter hour, which are then treated as unknown rather than rounded.
 */
export function encodeWeek(week: Week): string | null {
  if (week.flat(2).some(minutes => minutes % QUARTER)) return null;
  const parts: string[] = [];
  const days = week.map(day => day.map(([start, end]) => base36(start) + base36(end)).join(''));
  for (let day = 0; day < 7;) {
    let next = day + 1;
    while (next < 7 && days[next] === days[day]) next++;
    parts.push(`${next - day}${days[day]}`);
    day = next;
  }
  return parts.join(' ');
}

export function decodeWeek(code: string): Week {
  return code.split(' ').flatMap(part => Array.from({length: Number(part[0])}, () =>
    (part.slice(1).match(/.{4}/g) ?? []).map((span): [number, number] => [parseInt(span.slice(0, 2), 36) * QUARTER, parseInt(span.slice(2), 36) * QUARTER])));
}

/** Dots that open and close together, drawn as one path. */
export type HoursGroup = {zone: number; week: string; count: number; d: string};
export type HoursGroups = {
  /** Time zones from east to west. A group's zone is an index into this list. */
  zones: string[];
  groups: HoursGroup[];
  /** Stores without usable hours. */
  unknown: {count: number; d: string};
};

/** Groups placed stores by time zone and weekly hours, for the browser to light when they open. */
export function groupByHours(stores: readonly {at: Point; hours?: string; timezone?: string}[]): HoursGroups {
  const known = new Map<string, Map<string, Point[]>>(), unknown: Point[] = [];
  for (const {at, hours, timezone} of stores) {
    const week = timezone ? parseHours(hours) : null, code = week && encodeWeek(week);
    if (!code) { unknown.push(at); continue; }
    const weeks = known.get(timezone!) ?? new Map<string, Point[]>();
    known.set(timezone!, weeks.set(code, [...weeks.get(code) ?? [], at]));
  }
  const middle = (weeks: Map<string, Point[]>) => { const xs = [...weeks.values()].flat().map(p => p[0]); return xs.reduce((sum, x) => sum + x, 0) / xs.length; };
  const zones = [...known].sort((a, b) => middle(b[1]) - middle(a[1]) || a[0].localeCompare(b[0]));
  return {
    zones: zones.map(([zone]) => zone),
    groups: zones.flatMap(([, weeks], zone) => [...weeks].map(([week, points]) => ({zone, week, count: points.length, d: dotPath(points)}))),
    unknown: {count: unknown.length, d: dotPath(unknown)},
  };
}

/** Indexes of the groups open at this moment. A zone on a holiday is left out, as everywhere else. */
export function openGroups({zones, groups}: Pick<HoursGroups, 'zones' | 'groups'>, now: Date): Set<number> {
  const clocks = zones.map(zone => holidayHoursLikely(now, zone) ? null : storeClock(now, zone));
  const open = new Set<number>();
  groups.forEach(({zone, week}, i) => {
    const clock = clocks[zone];
    if (clock && decodeWeek(week)[clock.day].some(([start, end]) => clock.minutes >= start && clock.minutes < end)) open.add(i);
  });
  return open;
}

/** The same answer for one marker. */
export function markerOpen(hours: string | undefined, timezone: string | undefined, now: Date): boolean {
  return !holidayHoursLikely(now, timezone) && isOpenNow(parseHours(hours), now, timezone) === true;
}

// ---------------------------------------------------------------- markers

export type Side = 'end' | 'start' | 'below' | 'above';
export type Placed = {
  /** Percent across and down. */
  x: number; y: number;
  /** Where the place really is, when the marker had to move more than its own width. */
  from?: Point;
  /** Side of the square a finger can hit without reaching the next marker, in px. */
  hit: number;
};

/**
 * Markers keep their size in pixels, so a phone and a desktop need different arrangements:
 * a phone has to move more of them apart. Each layout is worked out for the narrowest map
 * that uses it. The second takes over at 32rem, in area-map.tsx and globals.css.
 */
export const LAYOUTS = {narrow: 320, wide: 512} as const;

/** A marker is 26px across. The rest is the gap that keeps two of them apart. */
const SPACING = 28;
const tenth = (value: number) => Math.round(value * 10) / 10;

/** Places markers so that none covers another on a map this many pixels wide. */
export function placeMarkers(at: readonly Point[], width: number, aspect = 1, center?: Point): Placed[] {
  const height = width / aspect;
  const real = at.map(([x, y]): Point => [x / 100 * width, y / 100 * height]);
  const placed = spread(real, SPACING, {width, height, margin: SPACING / 2 + 1}, center && [center[0] / 100 * width, center[1] / 100 * height]);
  return placed.map(([x, y], i) => {
    const nearest = placed.reduce((least, other, j) => j === i ? least : Math.min(least, Math.max(Math.abs(other[0] - x), Math.abs(other[1] - y))), Infinity);
    const moved = Math.hypot(x - real[i][0], y - real[i][1]);
    return {
      x: tenth(x / width * 100), y: tenth(y / height * 100),
      ...(moved > SPACING && {from: at[i]}),
      hit: Math.round(Math.min(44, Math.max(24, nearest))),
    };
  });
}

/**
 * Which side of its marker each name goes, on a map this many pixels wide. Undefined when
 * the name would cover a marker, another name or the edge. Earlier names get first pick.
 */
export function placeNames(placed: readonly Pick<Placed, 'x' | 'y'>[], names: readonly (string | undefined)[], width: number, aspect = 1): (Side | undefined)[] {
  type Box = [left: number, top: number, right: number, bottom: number];
  const height = width / aspect, at = placed.map(p => [p.x / 100 * width, p.y / 100 * height]);
  const taken: Box[] = at.map(([x, y], i) => { const r = names[i] ? 6 : 13; return [x - r, y - r, x + r, y + r]; });
  return at.map(([x, y], i) => {
    const name = names[i];
    if (!name) return undefined;
    const w = name.length * 7 + 6, h = 18, off = 8;
    const options: [Side, number, number][] = [['end', x + off, y - h / 2], ['start', x - off - w, y - h / 2], ['above', x - w / 2, y - off - h], ['below', x - w / 2, y + off]];
    for (const [side, left, top] of options) {
      const box: Box = [left, top, left + w, top + h];
      if (left < 2 || top < 2 || box[2] > width - 2 || box[3] > height - 2) continue;
      if (taken.some((other, j) => j !== i && left < other[2] && box[2] > other[0] && top < other[3] && box[3] > other[1])) continue;
      taken.push(box);
      return side;
    }
    return undefined;
  });
}

/** Miles from a center to the edge of what a map has to show. */
export function furthestMiles(center: LatLng, points: readonly LatLng[]): number {
  return points.reduce((most, point) => Math.max(most, haversineMiles(center, point)), 0);
}
