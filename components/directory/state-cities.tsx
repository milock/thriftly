"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { openGroups } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { useCurrentMinute } from "@/lib/use-current-minute";
import type { SharedHours } from "./data";
import { citySlug, type Place } from "./places";

/** A state's cities with their stores, and how many of those are open at this minute once the browser knows it. */
export function StateCities({ code, cities, hours, counts }: {
  code: string;
  cities: readonly Place[];
  hours: SharedHours;
  /** For each city, how many of its stores keep each week in `hours`. */
  counts: readonly (readonly [group: number, count: number][])[];
}) {
  const t = useTranslations("directory");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const minute = useCurrentMinute()?.getTime() ?? null;
  const open = useMemo(() => minute === null ? null : openGroups(hours, new Date(minute)), [minute, hours]);
  return (
    <ul className="border-t border-border">
      {cities.map(([name, count], i) => {
        const slug = citySlug(name, code);
        const now = open ? counts[i].reduce((sum, [group, stores]) => open.has(group) ? sum + stores : sum, 0) : 0;
        return (
          <li key={slug} data-place={slug} className="group relative flex min-h-13 flex-wrap items-center gap-x-4 border-b border-border py-2 active:bg-track">
            <Link href={`/goodwill/${slug}`} prefetch={false} className="type-row flex-[1_1_min-content] underline-offset-4 after:absolute after:inset-0 group-hover:underline group-data-linked:underline"><bdi>{name}</bdi></Link>
            <span className="ms-auto flex flex-wrap items-center justify-end gap-x-4">
              {now > 0 && <span className="tabular type-support shrink-0 font-medium text-brand">{t("openNow", { n: now, count: formatCount(now, locale) })}</span>}
              <span className="tabular type-support min-w-18 shrink-0 text-end text-muted-foreground">{ui("mapStores", { n: count, count: formatCount(count, locale) })}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
