import { CountryFrame } from "@/components/dot-map/country-frame";
import { COUNTRY, dotPath, projectCountry, spread, thin, type Point } from "@/lib/dot-map";
import { shownScore } from "@/lib/score-view";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { HomeCity } from "./home-cities";
import { CountryLight } from "./home-country-light";

/** About one dot's width on a desktop map, and how far a dot may move so that a big city keeps its shape. */
const GAP = 6.5, REACH = 12;

/**
 * The picture of the page: a dot wherever there is a store, which makes the shape of the
 * country. Light passes over it now and then, and shows each store's Thrift score color.
 */
export function HomeCountry({ stores, cities, label, className }: { stores: readonly ScoredStore[]; cities: readonly HomeCity[]; label: string; className?: string }) {
  const scores = new Map<Point, number | null>();
  for (const { location, score } of stores) { const at = projectCountry(location); if (at) scores.set(at, shownScore(score)); }
  const kept = thin([...scores.keys()], GAP);
  const dots = spread(kept, GAP, { ...COUNTRY, margin: 6 }, { reach: REACH })
    .map(([x, y], i) => ({ x: Math.round(x), y: Math.round(y), score: scores.get(kept[i]) ?? null }))
    // The order dotPath puts them in, so one letter for each dot is enough to say its score.
    .sort((a, b) => a.x - b.x || a.y - b.y);
  const d = dotPath(dots.map(({ x, y }): Point => [x, y]));
  const levels = dots.map(({ score }) => score === null ? "." : String.fromCharCode(65 + Math.min(25, Math.max(0, Math.round((score - 40) / 2))))).join("");
  return (
    <div className={cn("@container relative [&_svg~span]:hidden [&_svg]:[--dot-width:clamp(1.6px,0.3cqi,3.2px)]", className)}>
      <CountryFrame label={label}><path data-country-dots className="stroke-dot/75" d={d} /></CountryFrame>
      <CountryLight levels={levels} cities={cities.flatMap(({ slug, name, stores, location }) => { const at = projectCountry(location); return at ? [{ slug, name, count: stores.length, at }] : []; })} />
    </div>
  );
}
