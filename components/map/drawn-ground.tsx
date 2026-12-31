"use client";

import { useMemo } from "react";
import { useLocale } from "next-intl";
import { placeNames, ringMiles, type Point } from "@/lib/dot-map";
import { formatWholeMiles } from "@/lib/format";
import type { LatLng, ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Pinned } from "./pinned";
import { fromWorld, pixelsPerMile, toWorld, type Placed } from "./view";

/** Room around the stores for the names at the edges, in px. */
const EDGE = 160;

/** The towns the stores say they are in, each named once beside its stores, the largest first. */
function townNames(stores: readonly ScoredStore[], points: readonly Point[], marks: readonly Point[], taken: readonly Point[], zoom: number) {
  const towns = new Map<string, Point[]>();
  stores.forEach(({ locality }, i) => { if (locality) towns.set(locality, [...towns.get(locality) ?? [], points[i]]); });
  const named = [...towns].sort((a, b) => b[1].length - a[1].length).slice(0, 40);
  if (!named.length) return [];
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const left = Math.min(...xs) - EDGE, top = Math.min(...ys) - EDGE;
  const width = Math.max(...xs) + EDGE - left, height = Math.max(...ys) + EDGE - top;
  const share = ([x, y]: Point): Point => [(x - left) / width * 100, (y - top) / height * 100];
  // The store nearest the middle of its town, so the name is always next to a store.
  const anchors = named.map(([, at]) => {
    const middle = at.reduce(([x, y], p): Point => [x + p[0] / at.length, y + p[1] / at.length], [0, 0]);
    return at.reduce((best, p) => Math.hypot(p[0] - middle[0], p[1] - middle[1]) < Math.hypot(best[0] - middle[0], best[1] - middle[1]) ? p : best);
  });
  const spots = placeNames([...anchors, ...marks, ...taken].map(share), named.map(([name]) => name), width, width / height);
  return named.flatMap(([name], i) => {
    const spot = spots[i];
    return spot ? [{ name, at: fromWorld(anchors[i], zoom), shift: [spot.dx, spot.dy].map(side => `calc(${(side - 1) * 50}% + ${side * spot.gap}px)`).join(" ") }] : [];
  });
}

/** Where a ring says how far it is: on the ring, away from stores and from the other labels. */
function ringLabel([x, y]: Point, radius: number, avoid: readonly Point[]): Point {
  let best: Point = [x, y - radius], room = -1;
  // From straight up, so an empty map keeps its labels in one column.
  for (let i = 0; i < 24; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 12, at: Point = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    const clear = avoid.reduce((least, p) => Math.min(least, Math.hypot(p[0] - at[0], p[1] - at[1])), 60);
    if (clear > room + 1) [best, room] = [at, clear];
  }
  return best;
}

/** The ground under the stores when there are no streets: how far things are, and which town is which. */
export function DrawnGround({ center, radiusMiles, zoom, stores, points, placed }: {
  center: LatLng; radiusMiles: number; zoom: number; stores: readonly ScoredStore[]; points: readonly Point[]; placed: readonly Placed[];
}) {
  const locale = useLocale();
  const { lat, lon } = center;
  const perMile = pixelsPerMile(lat, zoom);
  const { rings, names } = useMemo(() => {
    const middle = toWorld({ lat, lon }, zoom);
    const marks = points.map(([x, y], i): Point => [x + placed[i].dx, y + placed[i].dy]);
    const taken: Point[] = [middle];
    const inner = ringMiles(radiusMiles).filter(miles => miles < radiusMiles * 0.95 && miles * perMile > 40);
    const rings = [...inner, radiusMiles].map(miles => {
      const at = ringLabel(middle, miles * perMile, [...marks, ...taken]);
      taken.push(at);
      return { miles, left: at[0] - middle[0], top: at[1] - middle[1] };
    });
    return { rings, names: townNames(stores, points, marks, taken, zoom) };
  }, [lat, lon, radiusMiles, perMile, stores, points, placed, zoom]);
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
        <Pinned key={name} at={at} className="visible!"><bdi className="map-halo absolute font-medium whitespace-nowrap text-muted-foreground" style={{ translate: shift }}>{name}</bdi></Pinned>
      ))}
    </div>
  );
}
