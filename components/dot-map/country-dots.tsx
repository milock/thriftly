"use client";

import { useLocale, useTranslations } from "next-intl";
import type { HoursGroups } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { holidayHoursLikely } from "@/lib/store-status";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";
import { CountryFrame } from "./country-map";
import { LiveDots, useOpenGroups } from "./live-dots";
import { MapKey } from "./map-key";

/** The country's dots, and the count under them. */
export function CountryDots({ zones, groups, unknown, label, sweep, className }: HoursGroups & { label: string; sweep: boolean; className?: string }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const open = useOpenGroups({ zones, groups });
  const total = groups.reduce((sum, group) => sum + group.count, unknown.count);
  const lit = open ? groups.reduce((sum, group, i) => open.has(i) ? sum + group.count : sum, 0) : 0;
  const holiday = !!now && zones.length > 0 && zones.every(zone => holidayHoursLikely(now, zone));
  const say = (key: "mapStores" | "mapOpen" | "mapRest", n: number) => t(key, { n, count: formatCount(n, locale) });
  return (
    <figure className={cn("@container", className)}>
      <CountryFrame label={label}>
        <LiveDots zones={zones} groups={groups} unknown={unknown} sweep={sweep} />
      </CountryFrame>
      <MapKey items={open && !holiday ? [["open", say("mapOpen", lit)], ["rest", say("mapRest", total - lit)]] : [["rest", say("mapStores", total)]]} note={holiday ? t("holidayHours") : undefined} />
    </figure>
  );
}
