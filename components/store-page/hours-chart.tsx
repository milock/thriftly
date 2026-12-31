"use client";

import { useLocale, useTranslations } from "next-intl";
import { clockTime, parseHours, storeClock } from "@/lib/hours";
import { holidayHoursLikely } from "@/lib/store-status";
import { cn } from "@/lib/utils";
import { useCurrentMinute } from "./use-store-minute";

/** 2024-01-01 was a Monday, the first day of a parsed week. */
const fullDay = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/**
 * The week drawn on one shared clock, so a short Sunday or a closed Wednesday shows at a
 * glance. Today's row is marked, with a line at the current time at the store.
 *
 * Pages from the listings database pass `holidays`, the days whose hours were read in a
 * holiday week. There the text is larger and today turns green only while the shop is open.
 */
export function HoursChart({ hours, timezone, holidays }: { hours?: string; timezone?: string; holidays?: number[] }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const week = parseHours(hours);
  if (!week) return null;
  const clock = now ? storeClock(now, timezone) : null;
  const listing = !!holidays;
  const confirmed = !!now && !!clock && !holidayHoursLikely(now, timezone) && !holidays?.includes(clock.day);
  const spans = week.flat();
  // An hour of quiet either side of the longest day, kept inside one calendar day.
  const from = Math.max(0, Math.floor(Math.min(...spans.map(([start]) => start)) / 60) * 60 - 60);
  const to = Math.min(1440, Math.ceil(Math.max(...spans.map(([, end]) => end)) / 60) * 60 + 60);
  const at = (minutes: number) => `${((minutes - from) / (to - from)) * 100}%`;
  const names = t("weekdaysShort").split(" ");
  return (
    <table className={cn("w-full border-collapse", listing ? "text-[0.9375rem]" : "text-sm")} data-hours-chart>
      <caption className="sr-only">{t("weeklyHours")}</caption>
      <tbody>
        {week.map((intervals, day) => {
          const today = clock?.day === day;
          const lines = !intervals.length ? [t("closed")]
            : intervals[0][0] === 0 && intervals[0][1] === 1440 ? [t("allDay")]
            : intervals.map(([start, end]) => `${clockTime(start, locale)}–${clockTime(end, locale)}`);
          return (
            <tr key={day} aria-current={today ? "date" : undefined} className={today ? "font-semibold" : listing ? undefined : "text-muted-foreground"}>
              <th scope="row" className={cn("py-2 pe-3 text-start", listing ? "w-12 [font-weight:inherit]" : "w-11 font-[inherit]")}>
                <span aria-hidden>{names[day]}</span><span className="sr-only">{fullDay(day, locale)}{today ? `, ${t("today")}` : ""}</span>
              </th>
              <td className="py-2" aria-hidden>
                <div className={cn("relative h-2 rounded-full", listing ? "bg-foreground/[0.07]" : "bg-muted")}>
                  {intervals.map(([start, end]) => (
                    <span key={start} className={cn("absolute inset-y-0 rounded-full", !today ? "bg-foreground/25" : listing ? "bg-foreground/60" : "bg-brand")} style={{ insetInlineStart: at(start), width: `${((end - start) / (to - from)) * 100}%` }}>
                      {/* Green fills the bar once, from opening time, when the browser finds the shop open. */}
                      {listing && today && confirmed && clock.minutes >= start && clock.minutes < end && <span className="absolute inset-0 origin-left rounded-full bg-brand transition-transform duration-[360ms] ease-out starting:scale-x-0 motion-reduce:transition-none" />}
                    </span>
                  ))}
                  {today && clock && clock.minutes >= from && clock.minutes <= to && (
                    <span data-now className="absolute -inset-y-1.5 w-0.5 rounded-full bg-foreground ring-2 ring-background" style={{ insetInlineStart: at(clock.minutes) }} />
                  )}
                </div>
              </td>
              <td className="tabular w-px whitespace-nowrap py-2 ps-4 text-end">
                {/* The hidden bold copy holds the width, so the bars stay still when today turns bold. */}
                {listing ? lines.map(line => <span key={line} data-text={line} className="block after:invisible after:block after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-text)]">{line}</span>) : lines.join(", ")}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
