"use client";

import { useLocale, useTranslations } from "next-intl";
import { markerOpen, type HoursGroups } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { holidayHoursLikely } from "@/lib/store-status";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { useOpenGroups } from "./live-dots";
import type { MapMarker } from "./area-map";

/** What the colors mean, with the counts. `mark` is how a store that is not open looks: a dot or a numbered marker. */
function MapKey({ total, lit, zones, mark }: { total: number; lit: number | null; zones: string[]; mark: "dot" | "marker" }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const holiday = !!now && zones.length > 0 && zones.every(zone => holidayHoursLikely(now, zone));
  const item = (key: "mapStores" | "mapOpen" | "mapRest", n: number) => (
    <span className="flex items-baseline gap-2">
      <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${key === "mapOpen" ? "bg-brand" : mark === "dot" ? "bg-dot" : "border border-foreground/50 bg-card"}`} />{t(key, { n, count: formatCount(n, locale) })}
    </span>
  );
  const row = "flex flex-wrap content-start gap-x-5 [grid-area:1/1]";
  return (
    <figcaption className="tabular type-support mt-3 grid text-muted-foreground">
      {/* The prerendered page gives only the total. This holds the room the two counts need, so nothing below moves. */}
      {zones.length > 0 && <span aria-hidden className={`${row} invisible`}>{item("mapOpen", total)}{item("mapRest", total)}</span>}
      <span className={row}>
        {lit === null || holiday || !zones.length ? item("mapStores", total) : <>{lit > 0 && item("mapOpen", lit)}{lit < total && item("mapRest", total - lit)}</>}
        {holiday && <span>{t("holidayHours")}</span>}
      </span>
    </figcaption>
  );
}

/** The key for a map of plain dots. */
export function DotsKey({ dots: { zones, groups, unknown } }: { dots: HoursGroups }) {
  const open = useOpenGroups({ zones, groups });
  const total = groups.reduce((sum, group) => sum + group.count, unknown.count);
  return <MapKey total={total} zones={zones} mark="dot" lit={open && groups.reduce((sum, group, i) => open.has(i) ? sum + group.count : sum, 0)} />;
}

/** The key for a map of numbered markers. */
export function MarkersKey({ markers }: { markers: readonly Pick<MapMarker, "hours" | "timezone">[] }) {
  const now = useCurrentMinute();
  const zones = [...new Set(markers.flatMap(({ hours, timezone }) => hours && timezone ? [timezone] : []))];
  return <MapKey total={markers.length} zones={zones} mark="marker" lit={now && markers.filter(({ hours, timezone }) => markerOpen(hours, timezone, now)).length} />;
}
