"use client";

import { useTranslations } from "next-intl";
import { holidayHoursLikely } from "@/lib/store-status";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { MapKey } from "./map-key";

/**
 * The key under a city or state map. The prerendered page keeps its line empty, because
 * nothing on the map says open or closed yet, and a holiday replaces it with the reason.
 */
export function AreaKey({ zones, rest }: { zones: string[]; rest: "rest" | "ring" }) {
  const t = useTranslations("ui");
  const now = useCurrentMinute();
  if (now && zones.every(zone => holidayHoursLikely(now, zone))) return <MapKey items={[]} note={t("holidayHours")} />;
  return <MapKey quiet={!now} items={[["open", t("open")], [rest, t("mapRestKey")]]} />;
}
