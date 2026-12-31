import type { ReactNode } from "react";
import { COUNTRY, dotPath, groupByHours, INSETS, projectCountry, spread, type Point } from "@/lib/dot-map";
import type { Store } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CountryDots } from "./country-dots";

/** Closest two dots may sit, in drawing units: about one dot's width on a desktop map. */
const GAP = 6.5;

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
  const at = spread(shown.map(({ at }): Point => at), GAP, { ...COUNTRY, margin: 6 });
  if (!live) return <div className={cn("@container", className)}><CountryFrame label={label}><path className="stroke-dot" d={dotPath(at)} /></CountryFrame></div>;
  const groups = groupByHours(shown.map(({ store }, i) => ({ at: at[i], hours: store.openingHours, timezone: store.timezone })));
  return <CountryDots {...groups} label={label} sweep={sweep} className={className} />;
}

export function CountryFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div dir="ltr" className="relative">
      <svg role="img" aria-label={label} viewBox={`0 0 ${COUNTRY.width} ${COUNTRY.height}`} className="map-dots block h-auto w-full">{children}</svg>
      {INSETS.map(({ code, x, y, width, height }) => (
        <span key={code} aria-hidden className="absolute border-t border-border text-[0.8125rem] leading-none text-muted-foreground" style={{ left: `${x / COUNTRY.width * 100}%`, top: `${y / COUNTRY.height * 100}%`, width: `${width / COUNTRY.width * 100}%`, height: `${height / COUNTRY.height * 100}%` }}><span className="absolute bottom-full pb-1">{code}</span></span>
      ))}
    </div>
  );
}
