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

/**
 * The shape of the ground the places cover, width over height, kept between a tall and a
 * wide picture. A few places never make a tall one, which would be mostly empty.
 */
export function naturalAspect(points: readonly LatLng[]): number {
  const {place} = fitFrame(points, {padding: 0});
  const at = points.map(place), xs = at.map(p => p[0]), ys = at.map(p => p[1]);
  const across = Math.max(...xs) - Math.min(...xs), down = Math.max(...ys) - Math.min(...ys);
  return Math.round(Math.min(2.2, Math.max(points.length < 20 ? 1.5 : 0.9, across / Math.max(down, 0.001))) * 100) / 100;
}

/** Two or three round distances that fit inside a radius. */
export function ringMiles(radius: number): number[] {
  const step = [1, 2, 5, 10, 25, 50, 100].find(size => radius / size < 4) ?? 100;
  return Array.from({length: Math.floor(radius / step)}, (_, i) => (i + 1) * step);
}

// ---------------------------------------------------------------- keeping dots apart

type Bounds = {width: number; height: number; margin?: number};
type SpreadOptions = {
  /** Points that do not move and that the others keep clear of, such as the name printed at a city's center. */
  clear?: readonly Point[];
  /** How far from those points the others stay. At most `gap`. */
  clearGap?: number;
  /** The furthest a dot may move. Past it dots overlap, so a crowded city keeps its real shape. */
  reach?: number;
};

/**
 * Moves dots that would overlap just far enough apart to be counted. A dense city becomes
 * a cluster instead of one blob. Isolated dots stay exactly where they are.
 */
export function spread(points: readonly Point[], gap: number, bounds?: Bounds, {clear = [], clearGap = gap, reach}: SpreadOptions = {}): Point[] {
  const from = [...clear, ...points], still = clear.length;
  const at = from.map(([x, y]): Point => [x, y]);
  const cell = (v: number) => Math.floor(v / gap);
  for (let round = 0; round < 300; round++) {
    const grid = new Map<string, number[]>();
    at.forEach(([x, y], i) => {
      const key = `${cell(x)},${cell(y)}`;
      const bucket = grid.get(key);
      if (bucket) bucket.push(i); else grid.set(key, [i]);
    });
    let moved = false;
    for (let i = 0; i < at.length; i++) {
      const least = i < still ? clearGap : gap;
      for (let cx = cell(at[i][0]) - 1, endX = cx + 2; cx <= endX; cx++) for (let cy = cell(at[i][1]) - 1, endY = cy + 2; cy <= endY; cy++) {
        for (const j of grid.get(`${cx},${cy}`) ?? []) {
          if (j <= i || j < still) continue;
          let dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1], d = Math.hypot(dx, dy);
          if (d >= least - 0.01) continue;
          const push = (least - d) / 2;
          // Two shops in one mall share a point. The golden angle parts them the same way in every build.
          if (d < 1e-6) { dx = Math.cos(j * 2.39996); dy = Math.sin(j * 2.39996); d = 1; }
          const [mine, theirs] = i < still ? [0, 2] : [1, 1];
          at[i][0] -= dx / d * push * mine; at[i][1] -= dy / d * push * mine;
          at[j][0] += dx / d * push * theirs; at[j][1] += dy / d * push * theirs;
          moved = true;
        }
      }
    }
    if (reach) at.forEach((p, i) => {
      const dx = p[0] - from[i][0], dy = p[1] - from[i][1], far = Math.hypot(dx, dy) / reach;
      if (far > 1) { p[0] = from[i][0] + dx / far; p[1] = from[i][1] + dy / far; }
    });
    if (bounds) {
      const m = bounds.margin ?? 0;
      for (const p of at.slice(still)) {
        p[0] = Math.min(bounds.width - m, Math.max(m, p[0]));
        p[1] = Math.min(bounds.height - m, Math.max(m, p[1]));
      }
    }
    if (!moved) break;
  }
  return at.slice(still);
}

/** One point for each square of this size that has any: the first one in it, where it really is. */
export function thin(points: readonly Point[], size: number): Point[] {
  const kept = new Map<string, Point>();
  for (const point of points) {
    const key = `${Math.floor(point[0] / size)},${Math.floor(point[1] / size)}`;
    if (!kept.has(key)) kept.set(key, point);
  }
  return [...kept.values()];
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

export type Placed = {
  /** Percent across and down. */
  x: number; y: number;
  /** Where the place really is, when the marker had to move more than its own width. */
  from?: Point;
  /** Side of the square a finger can hit without reaching the next marker, in px. */
  hit: number;
};

/**
 * Markers and names keep their size in pixels, so a phone and a desktop need different
 * arrangements: a phone has to move more of them apart. Each layout is worked out for
 * about the narrowest map that uses it. The second takes over at 32rem, in area-map.tsx
 * and globals.css.
 */
export const LAYOUTS = {narrow: 300, wide: 512} as const;

/** A marker is 26px across. The rest is the gap that keeps two of them apart. */
const SPACING = 28;
const tenth = (value: number) => Math.round(value * 10) / 10;

/** Places markers so that none covers another on a map this many pixels wide. They keep off the `clear` points. */
export function placeMarkers(at: readonly Point[], width: number, aspect = 1, clear: readonly Point[] = []): Placed[] {
  const height = width / aspect;
  const real = at.map(([x, y]): Point => [x / 100 * width, y / 100 * height]);
  // A name is 18px high, so 22px from its middle is where a marker's edge meets it.
  const placed = spread(real, SPACING, {width, height, margin: SPACING / 2 + 1}, {clear: clear.map(([x, y]): Point => [x / 100 * width, y / 100 * height]), clearGap: 22});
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

/** Where a name goes from its point: from -1 (all to the left, or above) to 1 (all to the right, or below), and how many px away. */
export type NameSpot = {dx: number; dy: number; gap: number; hit: number};
type Box = [left: number, top: number, right: number, bottom: number];

// Right of the point reads best, then left, then below and above, then the corners, then half over a corner.
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [0.5, 1], [0.5, -1], [-0.5, 1], [-0.5, -1]] as const;
const NAME_HEIGHT = 18;
/** Close to the real width of 13px Geist Medium, on the generous side. */
const nameWidth = (name: string) => name.length * 6.8 + 2;

function nameBox(x: number, y: number, name: string, dx: number, dy: number, gap: number): Box {
  const w = nameWidth(name), left = x + dx * gap + (dx - 1) / 2 * w, top = y + dy * gap + (dy - 1) / 2 * NAME_HEIGHT;
  return [left, top, left + w, top + NAME_HEIGHT];
}
const inside = ([left, top, right, bottom]: Box, width: number, height: number) => left >= 4 && top >= 4 && right <= width - 4 && bottom <= height - 4;
const meets = (a: Box, b: Box, room = 0) => a[0] < b[2] + room && a[2] > b[0] - room && a[1] < b[3] + room && a[3] > b[1] - room;

/**
 * The name at a city's center always prints, because the rings are measured from it. It
 * takes the side with the fewest markers, and `clear` lists the points they then keep off.
 */
export function placeCenter(center: Point, name: string | undefined, markers: readonly Point[], width: number, aspect = 1): {spot?: NameSpot; clear: Point[]} {
  const height = width / aspect, [x, y] = [center[0] / 100 * width, center[1] / 100 * height];
  if (!name) return {clear: [center]};
  let best: {spot: NameSpot; box: Box} | undefined, least = Infinity;
  DIRECTIONS.slice(0, 4).forEach(([dx, dy], turn) => {
    const box = nameBox(x, y, name, dx, dy, 9);
    if (!inside(box, width, height)) return;
    const inTheWay = markers.filter(([mx, my]) => { const px = mx / 100 * width, py = my / 100 * height; return meets(box, [px, py, px, py], 13); }).length;
    if (inTheWay + turn / 10 < least) { least = inTheWay + turn / 10; best = {spot: {dx, dy, gap: 9, hit: 0}, box}; }
  });
  if (!best) return {clear: [center]};
  const [left, top, right] = best.box, steps = Math.ceil((right - left) / 12);
  return {spot: best.spot, clear: [center, ...Array.from({length: steps + 1}, (_, i): Point => [(left + (right - left) * i / steps) / width * 100, (top + NAME_HEIGHT / 2) / height * 100])]};
}

/**
 * Where each name goes on a map this many pixels wide, beside its point and off the dots.
 * Undefined when there is no room: a name never covers another name, a marker or more than
 * two dots. Earlier names get first pick, so the caller lists the most important first.
 */
export function placeNames(at: readonly Point[], names: readonly (string | undefined)[], width: number, aspect = 1, dots: readonly Point[] = []): (NameSpot | undefined)[] {
  const height = width / aspect;
  const px = ([x, y]: Point): Point => [x / 100 * width, y / 100 * height];
  const points = at.map(px), stores = dots.map(px);
  const taken = points.flatMap(([x, y], i): Box[] => names[i] ? [] : [[x - 13, y - 13, x + 13, y + 13]]);
  const placed = points.map(([x, y], i) => {
    const name = names[i];
    if (!name) return undefined;
    // A city on the south side of a large cluster is never named on its north side.
    const cluster = stores.filter(([sx, sy]) => Math.hypot(sx - x, sy - y) < 40);
    const lean = [0, 1].map(axis => cluster.length > 7 ? (axis ? y : x) - cluster.reduce((sum, dot) => sum + dot[axis], 0) / cluster.length : 0);
    const leans = Math.hypot(lean[0], lean[1]) > 3;
    let best: {spot: NameSpot; box: Box} | undefined, least = Infinity;
    // Second try: a little further out, or over two dots.
    for (const [gaps, most, own] of [[[7, 11, 16, 22, 28], 1, 30], [[7, 11, 16, 22, 28, 34], 2, 40]] as const) if (!best) for (const gap of gaps) DIRECTIONS.forEach(([dx, dy], turn) => {
      if (leans && dx * lean[0] + dy * lean[1] < 0) return;
      const box = nameBox(x, y, name, dx, dy, gap);
      // Three pixels on each side keep two names' tap areas, 24px high, from meeting.
      if (!inside(box, width, height) || taken.some(other => meets(box, other, 6))) return;
      // The dot closest to a name has to be one of that city's.
      const closest = stores.reduce<{dot?: Point; away: number}>((best, dot) => {
        const away = Math.hypot(dot[0] - Math.min(box[2], Math.max(box[0], dot[0])), dot[1] - Math.min(box[3], Math.max(box[1], dot[1])));
        return away < best.away ? {dot, away} : best;
      }, {away: Infinity}).dot;
      if (closest && Math.hypot(closest[0] - x, closest[1] - y) > own) return;
      const covered = stores.filter(([sx, sy]) => meets(box, [sx, sy, sx, sy], 2)).length;
      // Dots between a point and its name, which would make the name look like another city's.
      const near = [Math.min(box[2], Math.max(box[0], x)) - x, Math.min(box[3], Math.max(box[1], y)) - y], reach = Math.hypot(near[0], near[1]);
      const between = stores.filter(([sx, sy]) => {
        const along = ((sx - x) * near[0] + (sy - y) * near[1]) / reach;
        return along > 0 && along < reach && Math.abs((sx - x) * near[1] - (sy - y) * near[0]) / reach < 9;
      }).length;
      const cost = covered * 30 + between * 4 + gap + turn;
      if (covered <= most && cost < least) { least = cost; best = {spot: {dx, dy, gap, hit: 24}, box}; }
    });
    if (best) taken.push(best.box);
    return best;
  });
  return placed.map((name, i) => {
    if (!name) return undefined;
    const middle = (box: Box) => (box[1] + box[3]) / 2;
    const room = placed.reduce((least, other, j) => !other || j === i || other.box[0] > name.box[2] + 8 || other.box[2] < name.box[0] - 8 ? least : Math.min(least, Math.abs(middle(other.box) - middle(name.box))), 44);
    return {...name.spot, hit: Math.round(Math.max(24, room))};
  });
}

/** Miles from a center to the edge of what a map has to show. */
export function furthestMiles(center: LatLng, points: readonly LatLng[]): number {
  return points.reduce((most, point) => Math.max(most, haversineMiles(center, point)), 0);
}
