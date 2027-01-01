import { COUNTRY, lightDots, projectCountry, spread, thin, type Point } from "@/lib/dot-map";
import { shownScore } from "@/lib/score-view";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountryFrame } from "./country-frame";
import { CountryLight, type LightCity } from "./country-light";

/** Closest two dots should sit, in drawing units: about one dot's width on a desktop map. */
const GAP = 6.5;
/** About 18 miles. Past that a big city would turn into a round patch, so there the dots overlap. */
const REACH = 12;

/**
 * Where the stores are, drawn from our own coordinates. The dots alone make the shape of
 * the country, so there are no outlines. Alaska and Hawaii sit in the corner, as usual.
 * Stores too close to tell apart at this size share one dot, which keeps the page small.
 * It pulses softly now and then, and shows each store's Thrift score color.
 */
export function CountryMap({ stores, cities, label, hero, className }: {
  stores: readonly ScoredStore[];
  /** Named under the pointer, each with the way to its page. */
  cities: readonly LightCity[];
  /** The text equivalent: what the picture shows, with its numbers. */
  label: string;
  /** The large one on the home page: finer, fainter, and without the names of the insets. */
  hero?: boolean;
  className?: string;
}) {
  const scores = new Map<Point, number | null>();
  for (const { location, score } of stores) { const at = projectCountry(location); if (at) scores.set(at, shownScore(score)); }
  const kept = thin([...scores.keys()], GAP);
  const at = spread(kept, GAP, { ...COUNTRY, margin: 6 }, { reach: REACH });
  const { d, levels } = lightDots(at.map((at, i) => ({ at, score: scores.get(kept[i]) ?? null })));
  return (
    <div className={cn("@container relative", hero && "[&_svg~span]:hidden [&_svg]:[--dot-width:clamp(1.6px,0.3cqi,3.2px)]", className)}>
      <CountryFrame label={label}><path data-country-dots className={hero ? "stroke-dot/75" : "stroke-dot"} d={d} /></CountryFrame>
      <CountryLight levels={levels} cities={cities} size={hero ? [1.6, 0.3, 3.2] : undefined} />
    </div>
  );
}
