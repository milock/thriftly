import type { CSSProperties } from "react";
import { CountryLight, type LightCity } from "@/components/dot-map/country-light";
import { CountryFrame } from "@/components/dot-map/country-frame";
import { LiveDots } from "@/components/dot-map/live-dots";
import { DotsKey } from "@/components/dot-map/map-key";
import { COUNTRY, dotPath, groupByHours, lightDots, projectCountry, spread, type Point } from "@/lib/dot-map";
import { shownScore } from "@/lib/score-view";
import type { ScoredStore, Store } from "@/lib/types";

/** Two pale dots closer than this, in drawing units, look like one, so one is drawn. */
const CELL = 17;

function ground(stores: readonly Pick<Store, "location">[]): Point[] {
  const cells = new Map<string, Point>();
  for (const { location } of stores) {
    const at = projectCountry(location);
    if (at) cells.set(at.map(v => Math.round(v / CELL)).join(), at);
  }
  return [...cells.values()];
}

/**
 * The country for a chain too small to draw its shape: the chain's stores in front, every
 * other listed store pale behind them, so 26 dots still say where in the country they are.
 */
export function BrandMap({ stores, others, cities, label, note }: {
  stores: readonly ScoredStore[];
  others: readonly Pick<Store, "location">[];
  cities: readonly LightCity[];
  label: string;
  /** Says what the pale dots are. */
  note: string;
}) {
  const shown = stores.flatMap(store => { const at = projectCountry(store.location); return at ? [{ store, at }] : []; });
  const size = stores.length < 60 ? 1.05 : 0.8;
  const at = spread(shown.map(({ at }) => at), size * COUNTRY.width / 100, { ...COUNTRY, margin: 12 }, { reach: 26 });
  const dots = groupByHours(shown.map(({ store }, i) => ({ at: at[i], hours: store.openingHours, timezone: store.timezone })));
  const light = lightDots(shown.map(({ store }, i) => ({ at: at[i], score: shownScore(store.score) })));
  return (
    <figure className="@container">
      <div className="relative">
      <CountryFrame label={label}>
        <path className="stroke-foreground/25" d={dotPath(ground(others))} />
        <g className="map-dots map-dots-near" style={{ "--dot-size": `${size}cqi` } as CSSProperties}><LiveDots dots={dots} /></g>
      </CountryFrame>
      <CountryLight {...light} cities={cities} size={[3.25, size, 7]} />
      </div>
      <DotsKey dots={dots} />
      <p className="type-support text-muted-foreground">{note}</p>
    </figure>
  );
}
