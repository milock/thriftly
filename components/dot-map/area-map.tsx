import { useLocale } from "next-intl";
import { fitFrame, furthestMiles, groupByHours, LAYOUTS, naturalAspect, placeMarkers, placeNames, ringMiles, spread, type Point } from "@/lib/dot-map";
import { formatWholeMiles } from "@/lib/format";
import type { LatLng, Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AreaMarkers, MapName, type MarkerSpot } from "./area-markers";
import { LiveDots } from "./live-dots";
import { AreaKey } from "./area-key";

export type MapMarker = {
  id: string;
  location: LatLng;
  /** The full accessible name, such as "3. Goodwill, 1430 Garnet Ave". */
  label: string;
  /** Matches the list beside the map. */
  number?: number;
  /** A place name to print beside a small ring instead of a number. For cities: only stores are dots. */
  name?: string;
  /** Already localized (localizedPath or storeHref). Without one the marker is not a link. */
  href?: string;
  /** With both of these the marker turns green while the store is open. */
  hours?: string;
  timezone?: string;
};

/** Where a ring's label goes: the point on it that is inside the map and furthest from any marker. */
function ringLabel(center: Point, rx: number, ry: number, avoid: readonly { x: number; y: number }[]): Point | null {
  let best: Point | null = null, room = 9;
  for (let i = 0; i < 16; i++) {
    const angle = -Math.PI / 2 + i * Math.PI / 8;
    const x = center[0] + Math.cos(angle) * rx, y = center[1] + Math.sin(angle) * ry;
    if (x < 8 || x > 92 || y < 4 || y > 96) continue;
    const clear = Math.min(100, ...avoid.map(p => Math.hypot(p.x - x, p.y - y)));
    if (clear > room + 0.5) [best, room] = [[x, y], clear];
  }
  return best;
}

/**
 * A city or a state, fitted to the stores it has to show.
 *
 * - `markers`: up to about 60 places, numbered to match a list or named, each a link if it has an href.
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
  const places = [...markers.map(marker => marker.location), ...stores.map(store => store.location)];
  if (!places.length) return null;
  const covered = center ? [...places, center] : places;
  const aspect = shape ?? naturalAspect(covered);
  const frame = fitFrame(covered, { aspect, padding: 0.09 });
  const middle = center && frame.place(center);
  const at = markers.map(marker => frame.place(marker.location));
  const names = [middle && centerName, ...markers.map(marker => marker.name)];
  const [narrow, wide] = [LAYOUTS.narrow, LAYOUTS.wide].map(px => {
    const placed = placeMarkers(at, px, aspect, middle);
    const [x, y] = middle ?? [-100, -100];
    const [centerSide, ...sides] = placeNames([{ x, y }, ...placed], names, px, aspect);
    return { placed, sides, centerSide };
  });
  const width = 1000, height = Math.round(width / aspect);
  const draw = ([x, y]: Point): Point => [Math.round(x / 100 * width), Math.round(y / 100 * height)];
  // Nine units of a thousand: a dot's width on a phone, a dot and a half on a desktop.
  const dotAt = spread(stores.map(store => draw(frame.place(store.location))), 9, { width, height, margin: 8 });
  const dots = stores.length ? groupByHours(stores.map((store, i) => ({ at: dotAt[i], hours: store.openingHours, timezone: store.timezone }))) : null;
  const zones = [...new Set([
    ...markers.flatMap(marker => marker.hours && marker.timezone ? [marker.timezone] : []),
    ...stores.flatMap(store => store.openingHours && store.timezone ? [store.timezone] : []),
  ])];
  const rings = center ? ringMiles(Math.max(furthestMiles(center, places), frame.milesAcross / 3)) : [];
  return (
    <figure className={cn("@container", className)}>
      <div role="group" aria-label={label} className="surface relative overflow-hidden" style={{ aspectRatio: aspect }}>
        <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full">
          {middle && rings.map(miles => <circle key={miles} className="map-lines fill-none stroke-track" strokeWidth={1.5} cx={draw(middle)[0]} cy={draw(middle)[1]} r={miles / frame.milesAcross * width} />)}
          {dots && <g className="map-dots map-dots-near"><LiveDots {...dots} /></g>}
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
          const at = ringLabel(middle, miles / frame.milesAcross * 100, miles / frame.milesAcross * 100 * aspect, [...narrow.placed, ...wide.placed, { x: middle[0], y: middle[1] }]);
          return at && <span key={miles} aria-hidden className="absolute -translate-1/2 bg-card px-1 text-[0.8125rem] leading-none whitespace-nowrap text-muted-foreground" style={{ left: `${at[0]}%`, top: `${at[1]}%` }}>{formatWholeMiles(miles, locale)}</span>;
        })}
        {middle && (
          <span aria-hidden className="absolute" style={{ left: `${middle[0]}%`, top: `${middle[1]}%` }}>
            <span className="absolute top-0 left-0 h-0.5 w-3 -translate-1/2 bg-foreground" /><span className="absolute top-0 left-0 h-3 w-0.5 -translate-1/2 bg-foreground" />
            {centerName && [narrow, wide].map(({ centerSide }, layout) => centerSide && <MapName key={layout} side={centerSide} wide={!!layout} mark>{centerName}</MapName>)}
          </span>
        )}
        <AreaMarkers
          activeId={activeId}
          markers={markers.map(({ id, label, number, name, href, hours, timezone }, i) => ({
            id, label, number, name, href, hours, timezone,
            at: [narrow, wide].map(({ placed, sides }) => ({ x: placed[i].x, y: placed[i].y, hit: placed[i].hit, side: sides[i] })) as [MarkerSpot, MarkerSpot],
          }))}
        />
      </div>
      {zones.length > 0 && <AreaKey zones={zones} rest={dots ? "rest" : "ring"} />}
    </figure>
  );
}
