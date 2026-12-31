import { spread, type Point } from "@/lib/dot-map";
import type { LatLng } from "@/lib/types";

/** What the map is looking at. The same numbers drive our own drawing and Google's map. */
export type Camera = { center: LatLng; zoom: number };
export type Size = { width: number; height: number };
/** The camera of whichever map is on screen. */
export type Stage = { camera(): Camera; go(camera: Camera, smooth: boolean): void };

export const ZOOM = { least: 3, most: 18 } as const;
const EARTH_MILES = 2 * Math.PI * 3958.8;
const RAD = Math.PI / 180;

/** Web Mercator in pixels, as Google lays out its tiles, so stores stay put when the streets arrive. */
export function toWorld({ lat, lon }: LatLng, zoom: number): Point {
  const size = 256 * 2 ** zoom, sin = Math.sin(lat * RAD);
  return [(lon + 180) / 360 * size, (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size];
}
export function fromWorld([x, y]: Point, zoom: number): LatLng {
  const size = 256 * 2 ** zoom;
  return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) / RAD, lon: x / size * 360 - 180 };
}

/** Where a place is on screen, from the top left corner of the map. */
export function toScreen(place: LatLng, { center, zoom }: Camera, { width, height }: Size): Point {
  const [x, y] = toWorld(place, zoom), [cx, cy] = toWorld(center, zoom);
  return [x - cx + width / 2, y - cy + height / 2];
}
/** The camera after the ground has moved this many pixels. */
export function shifted({ center, zoom }: Camera, dx: number, dy: number): Camera {
  const [x, y] = toWorld(center, zoom);
  return { center: fromWorld([x - dx, y - dy], zoom), zoom };
}

export const pixelsPerMile = (lat: number, zoom: number) => 256 * 2 ** zoom / (EARTH_MILES * Math.cos(lat * RAD));

/**
 * The closest whole zoom that shows the search radius, in the middle of what is in sight.
 * `covered` is the height our own controls take at the bottom.
 */
export function fitRadius(center: LatLng, miles: number, { width, height }: Size, covered = 0): Camera {
  // A sliver of the circle may leave the view: half the size to save it would cost far more.
  const room = Math.max(80, Math.min(width, height - covered) * 1.1);
  const zoom = Math.floor(Math.log2(room / (2 * miles * pixelsPerMile(center.lat, 0))));
  return centerOn(center, Math.min(16, Math.max(ZOOM.least, zoom)), covered);
}
/** The camera that puts a place in the middle of what is in sight, and the place that is there now. */
export const centerOn = (place: LatLng, zoom: number, covered: number): Camera => covered ? shifted({ center: place, zoom }, 0, -covered / 2) : { center: place, zoom };
export const middleOf = (camera: Camera, covered: number): LatLng => covered ? shifted(camera, 0, covered / 2).center : camera.center;

export type Placed = {
  /** Shows its number. A store without room for one is a dot until the person zooms in. */
  numbered: boolean;
  /** How far a dot steps aside, in px, so that none is hidden. */
  dx: number; dy: number;
  /** Side of the square that answers a tap, in px. */
  hit: number;
};
export const MARKER = 28;
/** Between two numbers, and between a dot and its neighbors. */
const NUMBER_GAP = 31, DOT_GAP = 21, DOT_REACH = 22;

/**
 * Crowded ground. Stores take numbers in the order of the list, as long as no two numbers
 * touch. The rest become dots around them. `points` are world pixels at one zoom, so the
 * answer holds while the map moves and changes only with the zoom.
 */
export function placeStores(points: readonly Point[]): Placed[] {
  const numbers: Point[] = [], numbered = points.map(point => {
    const clear = numbers.every(other => Math.hypot(other[0] - point[0], other[1] - point[1]) >= NUMBER_GAP);
    if (clear) numbers.push(point);
    return clear;
  });
  const rest = points.filter((_, i) => !numbered[i]);
  const moved = spread(rest, DOT_GAP, undefined, { clear: numbers, clearGap: DOT_GAP, reach: DOT_REACH });
  let next = 0;
  const at = points.map((point, i) => numbered[i] ? point : moved[next++]);
  return at.map(([x, y], i) => {
    const nearest = at.reduce((least, other, j) => j === i ? least : Math.min(least, Math.max(Math.abs(other[0] - x), Math.abs(other[1] - y))), 44);
    return { numbered: numbered[i], dx: Math.round(x - points[i][0]), dy: Math.round(y - points[i][1]), hit: Math.round(Math.max(numbered[i] ? MARKER : 24, nearest)) };
  });
}

export type Box = { left: number; top: number; right: number; bottom: number };

/** The ground in sight above our own controls, in the pixels of its zoom. */
export function sight({ center, zoom }: Camera, { width, height }: Size, covered: number): Box {
  const [x, y] = toWorld(center, zoom);
  return { left: x - width / 2, top: y - height / 2, right: x + width / 2, bottom: y + height / 2 - covered };
}

/** The shortest move that brings a box inside another. If it cannot fit, its top left corner wins. */
export function moveInside(box: Box, room: Box): [dx: number, dy: number] {
  const along = (start: number, end: number, from: number, to: number) => start < from || end - start > to - from ? from - start : end > to ? to - end : 0;
  return [along(box.left, box.right, room.left, room.right), along(box.top, box.bottom, room.top, room.bottom)];
}
