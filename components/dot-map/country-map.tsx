import { COUNTRY, dotPath, projectCountry, spread, thin } from "@/lib/dot-map";
import type { Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountryFrame } from "./country-frame";

/** Closest two dots should sit, in drawing units: about one dot's width on a desktop map. */
const GAP = 6.5;
/** About 18 miles. Past that a big city would turn into a round patch, so there the dots overlap. */
const REACH = 12;

/**
 * Where the stores are, drawn from our own coordinates. The dots alone make the shape of
 * the country, so there are no outlines. Alaska and Hawaii sit in the corner, as usual.
 * Stores too close to tell apart at this size share one dot, which keeps the page small.
 */
export function CountryMap({ stores, label, className }: {
  stores: readonly Pick<Store, "location">[];
  /** The text equivalent: what the picture shows, with its numbers. */
  label: string;
  className?: string;
}) {
  const at = spread(thin(stores.flatMap(({ location }) => { const at = projectCountry(location); return at ? [at] : []; }), GAP), GAP, { ...COUNTRY, margin: 6 }, { reach: REACH });
  return <div className={cn("@container", className)}><CountryFrame label={label}><path className="stroke-dot" d={dotPath(at)} /></CountryFrame></div>;
}
