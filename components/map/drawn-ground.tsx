"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import { placeNames, ringMiles, type Point } from "@/lib/dot-map";
import { formatWholeMiles } from "@/lib/format";
import type { LatLng, ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Pinned } from "./pinned";
import { fromWorld, pixelsPerMile, sight, toWorld, type Box, type Camera, type Placed, type Size } from "./view";

/** Room around the stores for the names at the edges, in px. */
const EDGE = 160;
/** Width of a letter in a name, near enough. */
const LETTER = 6.8;

type Town = { name: string; at: Point };

/**
 * The towns the stores say they are in, each named once beside its stores, the largest first.
 * Towns in `frame`, the part in sight, get names that fit inside it. The others wait outside.
 */
function townNames(stores: readonly ScoredStore[], points: readonly Point[], marks: readonly Point[], taken: readonly Point[], zoom: number, frame: Box | null) {
  const towns = new Map<string, Point[]>();
  stores.forEach(({ locality }, i) => { if (locality) towns.set(locality, [...towns.get(locality) ?? [], points[i]]); });
  const named = [...towns].sort((a, b) => b[1].length - a[1].length).slice(0, 40);
  if (!named.length) return [];
  const names: { name: string; at: LatLng; shift: string }[] = [], blocked = [...marks, ...taken];
  const place = (towns: readonly Town[], { left, top, right, bottom }: Box) => {
    if (!towns.length) return;
    const width = right - left, height = bottom - top;
    const share = ([x, y]: Point): Point => [(x - left) / width * 100, (y - top) / height * 100];
    const spots = placeNames([...towns.map(town => town.at), ...blocked].map(share), towns.map(town => town.name), width, width / height);
    towns.forEach(({ name, at }, i) => {
      const spot = spots[i];
      if (!spot) return;
      names.push({ name, at: fromWorld(at, zoom), shift: [spot.dx, spot.dy].map(side => `calc(${(side - 1) * 50}% + ${side * spot.gap}px)`).join(" ") });
      // The next round keeps off the whole word.
      const letters = name.length * LETTER, start = at[0] + spot.dx * spot.gap + (spot.dx - 1) / 2 * letters;
      for (let along = 0; along <= letters; along += 2 * LETTER) blocked.push([start + along, at[1] + spot.dy * (spot.gap + 9)]);
    });
  };
  // A name belongs next to a store: the ones nearest the middle of the town come first.
  const choices = named.map(([name, at]) => {
    const seen = frame ? at.filter(([x, y]) => x > frame.left && x < frame.right && y > frame.top && y < frame.bottom) : [];
    const from = seen.length ? seen : at, middle = [0, 1].map(axis => from.reduce((sum, p) => sum + p[axis] / from.length, 0));
    const away = (p: Point) => Math.hypot(p[0] - middle[0], p[1] - middle[1]);
    return { name, seen: !!seen.length, from: from.toSorted((a, b) => away(a) - away(b)) };
  });
  const round = (seen: boolean, turn: number) => choices.flatMap(town => town.seen === seen && town.from[turn] && !names.some(({ name }) => name === town.name) ? [{ name: town.name, at: town.from[turn] }] : []);
  if (frame) for (let turn = 0; turn < 3; turn++) place(round(true, turn), frame);
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  place(round(false, 0), { left: Math.min(...xs) - EDGE, top: Math.min(...ys) - EDGE, right: Math.max(...xs) + EDGE, bottom: Math.max(...ys) + EDGE });
  return names;
}

/** Where a ring says how far it is: on the ring and in sight, away from stores and from the other labels. */
function ringLabel([x, y]: Point, radius: number, avoid: readonly Point[], frame: Box | null): Point {
  let best: Point = [x, y - radius], room = -1;
  // From straight up, so an empty map keeps its labels in one column.
  for (let i = 0; i < 24; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 12, at: Point = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    if (frame && (at[0] < frame.left + 28 || at[0] > frame.right - 28 || at[1] < frame.top + 14 || at[1] > frame.bottom - 14)) continue;
    const clear = avoid.reduce((least, p) => Math.min(least, Math.hypot(p[0] - at[0], p[1] - at[1])), 60);
    if (clear > room + 1) [best, room] = [at, clear];
  }
  return best;
}

/** The ground under the stores when there are no streets: how far things are, and which town is which. */
export function DrawnGround({ center, radiusMiles, zoom, stores, points, placed, framed, size, covered }: {
  center: LatLng; radiusMiles: number; zoom: number; stores: readonly ScoredStore[]; points: readonly Point[]; placed: readonly Placed[];
  /** What was in sight when the map came to this zoom, which the names are set out for. */
  framed?: Camera; size: Size | null; covered: number;
}) {
  const locale = useLocale();
  const { lat, lon } = center;
  const perMile = pixelsPerMile(lat, zoom);
  const { rings, names } = useMemo(() => {
    const middle = toWorld({ lat, lon }, zoom);
    const frame = framed && size && framed.zoom === zoom ? sight(framed, size, covered) : null;
    const marks = points.map(([x, y], i): Point => [x + placed[i].dx, y + placed[i].dy]);
    const taken: Point[] = [middle];
    const inner = ringMiles(radiusMiles).filter(miles => miles < radiusMiles * 0.95 && miles * perMile > 40);
    const rings = [...inner, radiusMiles].map(miles => {
      const at = ringLabel(middle, miles * perMile, [...marks, ...taken], frame);
      taken.push(at);
      return { miles, left: at[0] - middle[0], top: at[1] - middle[1] };
    });
    return { rings, names: townNames(stores, points, marks, taken, zoom, frame) };
  }, [lat, lon, radiusMiles, perMile, stores, points, placed, zoom, framed, size, covered]);
  return (
    <div aria-hidden className="pointer-events-none text-[13px] leading-[18px]">
      {/* While the zoom glides, the rings stretch with it. They are redrawn once it lands. */}
      <Pinned at={center} className="visible!">
        <div className="absolute scale-(--map-stretch,1)">
          {rings.toReversed().map(({ miles }, i) => <span key={miles} className={cn("absolute -translate-1/2 rounded-full border-[1.5px]", i ? "border-track" : "border-foreground/15 bg-card")} style={{ width: 2 * miles * perMile, height: 2 * miles * perMile }} />)}
          {rings.map(({ miles, left, top }) => (
            <span key={miles} className="absolute -translate-1/2 scale-[calc(1/var(--map-stretch,1))] rounded-sm bg-card px-1 leading-4 whitespace-nowrap text-muted-foreground" style={{ left, top }}>{formatWholeMiles(miles, locale)}</span>
          ))}
        </div>
      </Pinned>
      {names.map(({ name, at, shift }) => (
        <Pinned key={name} at={at} label><bdi className="map-halo absolute font-medium whitespace-nowrap text-muted-foreground" style={{ translate: shift }}>{name}</bdi></Pinned>
      ))}
    </div>
  );
}
