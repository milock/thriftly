import { COUNTRY, dotPath, groupByHours, projectCountry, spread } from "@/lib/dot-map";
import type { Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountryFrame } from "./country-frame";
import { LiveDots } from "./live-dots";
import { DotsKey } from "./map-key";

/** Closest two dots should sit, in drawing units: about one dot's width on a desktop map. */
const GAP = 6.5;
/** About 18 miles. Past that a big city would turn into a round patch, so there the dots overlap. */
const REACH = 12;

/**
 * Every store as a dot, drawn from our own coordinates. The dots alone make the shape of
 * the country, so there are no outlines. Alaska and Hawaii sit in the corner, as usual.
 *
 * The browser turns dots green when their store is open and keeps the count under the map.
 * `sweep` lights them from east to west and belongs to the home page only. `live={false}`
 * leaves all of that out.
 */
export function CountryMap({ stores, label, live = true, sweep = false, className }: {
  stores: readonly Pick<Store, "location" | "openingHours" | "timezone">[];
  /** The text equivalent: what the picture shows, with its numbers. */
  label: string;
  live?: boolean;
  sweep?: boolean;
  className?: string;
}) {
  const shown = stores.flatMap(store => { const at = projectCountry(store.location); return at ? [{ store, at }] : []; });
  const at = spread(shown.map(({ at }) => at), GAP, { ...COUNTRY, margin: 6 }, { reach: REACH });
  if (!live) return <div className={cn("@container", className)}><CountryFrame label={label}><path className="stroke-dot" d={dotPath(at)} /></CountryFrame></div>;
  const dots = groupByHours(shown.map(({ store }, i) => ({ at: at[i], hours: store.openingHours, timezone: store.timezone })));
  return (
    <figure className={cn("@container", className)}>
      <CountryFrame label={label}><LiveDots dots={dots} sweep={sweep} /></CountryFrame>
      <DotsKey dots={dots} />
    </figure>
  );
}
