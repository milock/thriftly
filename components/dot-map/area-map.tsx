import type { CSSProperties } from "react";
import { useLocale } from "next-intl";
import { haversineMiles } from "@/lib/distance";
import { fitFrame, furthestMiles, groupByHours, LAYOUTS, naturalAspect, placeCenter, placeMarkers, placeNames, ringMiles, spread, type Point } from "@/lib/dot-map";
import { formatWholeMiles } from "@/lib/format";
import type { LatLng, Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AreaMarkers, type PlacedMarker } from "./area-markers";
import { AreaNames, CenterMark } from "./area-names";
import { LiveDots } from "./live-dots";
import { DotsKey, MarkersKey } from "./map-key";

export type MapMarker = {
  id: string;
  location: LatLng;
  /** The full accessible name, such as "3. Goodwill, 1430 Garnet Ave". */
  label: string;
  /** For a store: a numbered marker that matches the list beside the map. */
  number?: number;
  /** For a city: its name, printed beside its stores instead of a marker. */
  name?: string;
  /** Already localized (localizedPath or storeHref). Without one the marker is not a link. */
  href?: string;
  /** With both of these the marker turns green while the store is open. */
  hours?: string;
  timezone?: string;
};

/** Where a ring's label goes: the point on it that is inside the map and furthest from any marker. */
function ringLabel(center: Point, rx: number, ry: number, avoid: readonly Point[]): Point | null {
  let best: Point | null = null, room = 9;
  for (let i = 0; i < 16; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 8;
    const x = center[0] + Math.cos(angle) * rx, y = center[1] + Math.sin(angle) * ry;
    if (x < 8 || x > 92 || y < 4 || y > 96) continue;
    const clear = Math.min(100, ...avoid.map(p => Math.hypot(p[0] - x, p[1] - y)));
    if (clear > room + 0.5) [best, room] = [[x, y], clear];
  }
  return best;
}

/**
 * A city or a state, fitted to the stores it has to show.
 *
 * - `markers`: up to about 60 places, numbered to match a list or named, each a link if it has
 *   an href. Names get first pick of the room in the order given, so list the largest city first.
 * - `stores`: any number of stores behind them as plain dots, green while they are open.
 * - `center`: adds a mark and distance rings around it, for a city.
 *
 * It works in a server page and inside a client list. There, pass `activeId` to mark the
 * store in hand, and find a marker from an event with `[data-map-marker]`.
 */
export function AreaMap({ label, markers = [], stores = [], center, centerName, aspect: shape, activeId, className }: {
  /** The text equivalent: what the picture shows, with its numbers. */
  label: string;
  markers?: readonly MapMarker[];
  stores?: readonly Pick<Store, "location" | "openingHours" | "timezone">[];
  center?: LatLng;
  centerName?: string;
  /** Width divided by height. Left out, the map takes the shape of the ground it covers. */
  aspect?: number;
  activeId?: string;
  className?: string;
}) {
  const locale = useLocale();
  // Cities are printed beside the stores, so the stores alone decide what the map covers.
  const places = [...markers.filter(marker => !marker.name || !stores.length).map(marker => marker.location), ...stores.map(store => store.location)];
  if (!places.length) return null;
  // Around a center with nothing else behind it, the frame reaches as far on every side, so the rings stay whole.
  const covered = !center ? places : stores.length ? [...places, center]
    : [...places, ...places.map(({ lat, lon }) => ({ lat: 2 * center.lat - lat, lon: 2 * center.lon - lon }))];
  const aspect = shape ?? naturalAspect(covered);
  const frame = fitFrame(covered, { aspect, padding: 0.09 });
  const middle = center && frame.place(center);
  const numbered = markers.filter(marker => !marker.name);
  // A name over empty ground would read as a store that is not there.
  const named = markers.filter(({ name, location }) => name && (!stores.length || stores.some(store => haversineMiles(location, store.location) < 25)));
  const at = numbered.map(marker => frame.place(marker.location)), namedAt = named.map(marker => frame.place(marker.location));
  const width = 1000, height = Math.round(width / aspect);
  const draw = ([x, y]: Point): Point => [Math.round(x / 100 * width), Math.round(y / 100 * height)];
  // The fewer the stores, the larger the dots. In percent of the map's width; globals.css sets the limits.
  const dotSize = stores.length < 50 ? 1.5 : stores.length < 160 ? 1.2 : 0.9;
  const dotAt = spread(stores.map(store => draw(frame.place(store.location))), dotSize * 11, { width, height, margin: 8 });
  const dots = stores.length ? groupByHours(stores.map((store, i) => ({ at: dotAt[i], hours: store.openingHours, timezone: store.timezone }))) : null;
  const obstacles = dotAt.map(([x, y]): Point => [x / width * 100, y / height * 100]);
  const [narrow, wide] = [LAYOUTS.narrow, LAYOUTS.wide].map(px => {
    const mark = middle ? placeCenter(middle, centerName, at, px, aspect) : { clear: [] };
    const placed = placeMarkers(at, px, aspect, mark.clear);
    const around = [...placed.map(({ x, y }): Point => [x, y]), ...mark.clear];
    const spots = placeNames([...namedAt, ...around], named.map(marker => marker.name), px, aspect, obstacles);
    return { mark, placed, around, spots };
  });
  const spotted: PlacedMarker[] = numbered.map(({ id, label, number, href, hours, timezone }, i) => ({ id, label, number, href, hours, timezone, at: [narrow.placed[i], wide.placed[i]] }));
  const rings = center ? ringMiles(Math.max(furthestMiles(center, places), frame.milesAcross / 3)) : [];
  return (
    <figure className={cn("@container", className)}>
      <div role="group" aria-label={label} className="surface relative overflow-hidden" style={{ aspectRatio: aspect }}>
        <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full">
          {middle && rings.map(miles => <circle key={miles} className="map-lines fill-none stroke-track" strokeWidth={1.5} cx={draw(middle)[0]} cy={draw(middle)[1]} r={miles / frame.milesAcross * width} />)}
          {dots && <g className="map-dots map-dots-near" style={{ "--dot-size": `${dotSize}cqi` } as CSSProperties}><LiveDots dots={dots} /></g>}
          {/* A marker that had to step aside keeps a line to its real position. */}
          {[narrow, wide].map(({ placed }, layout) => (
            <g key={layout} className={cn("fill-foreground stroke-foreground", layout ? "hidden @lg:inline" : "@lg:hidden")}>
              {placed.map((marker, i) => {
                if (!marker.from) return null;
                const [[x1, y1], [x2, y2]] = [draw(marker.from), draw([marker.x, marker.y])];
                return <g key={i}><path className="map-lines opacity-40" strokeWidth={1} d={`M${x1} ${y1}L${x2} ${y2}`} /><path className="map-lines" strokeWidth={4} strokeLinecap="round" d={`M${x1} ${y1}h0`} /></g>;
              })}
            </g>
          ))}
        </svg>
        {middle && rings.map(miles => {
          const at = ringLabel(middle, miles / frame.milesAcross * 100, miles / frame.milesAcross * 100 * aspect, [...narrow.around, ...wide.around]);
          return at && <span key={miles} aria-hidden className="absolute -translate-1/2 bg-card px-1 text-[13px] leading-none whitespace-nowrap text-muted-foreground" style={{ left: `${at[0]}%`, top: `${at[1]}%` }}>{formatWholeMiles(miles, locale)}</span>;
        })}
        {middle && <CenterMark at={middle} name={centerName} spots={[narrow.mark.spot, wide.mark.spot]} />}
        <AreaMarkers markers={spotted} activeId={activeId} />
        <AreaNames activeId={activeId} names={named.map(({ id, label, name, href }, i) => ({ id, label, name, href, at: namedAt[i], spots: [narrow.spots[i], wide.spots[i]] }))} />
      </div>
      {dots ? <DotsKey dots={dots} /> : <MarkersKey markers={spotted} />}
    </figure>
  );
}
