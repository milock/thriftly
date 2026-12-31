"use client";

import { useLocale, useTranslations } from "next-intl";
import { clockTime, parseHours, storeClock } from "@/lib/hours";
import { holidayHoursLikely } from "@/lib/store-status";
import { position, weekScale } from "@/lib/day-bar";
import { cn } from "@/lib/utils";
import { useCurrentMinute } from "@/lib/use-current-minute";

/** 2024-01-01 was a Monday, the first day of a parsed week. */
const fullDay = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/**
 * The week drawn on one shared clock, so a short Sunday or a closed Wednesday shows at a
 * glance. Today's row is marked, with a line at the current time at the store.
 * Today turns green only while the shop is open.
 *
 * Pages from the listings database pass `holidays`, the days whose hours were read in a
 * holiday week, which say nothing about today.
 */
export function HoursChart({ hours, timezone, holidays = [] }: { hours?: string; timezone?: string; holidays?: number[] }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const week = parseHours(hours);
  if (!week) return null;
  const clock = now ? storeClock(now, timezone) : null;
  const confirmed = !!now && !!clock && !holidayHoursLikely(now, timezone) && !holidays.includes(clock.day);
  const scale = weekScale(week);
  const at = (minutes: number) => `${position(minutes, scale)}%`;
  const names = t("weekdaysShort").split(" ");
  return (
    <div className="@container"><table className={"w-full border-collapse text-[0.9375rem]"} data-hours-chart>
      <caption className="sr-only">{t("weeklyHours")}</caption>
      <tbody>
        {week.map((intervals, day) => {
          const today = clock?.day === day;
          const lines = !intervals.length ? [t("closed")]
            : intervals[0][0] === 0 && intervals[0][1] === 1440 ? [t("allDay")]
            : intervals.map(([start, end]) => `${clockTime(start, locale)}–${clockTime(end, locale)}`);
          return (
            <tr key={day} aria-current={today ? "date" : undefined} className={today ? "font-semibold" : undefined}>
              <th scope="row" className={"w-12 py-2 pe-3 text-start [font-weight:inherit]"}>
                <span aria-hidden>{names[day]}</span><span className="sr-only">{fullDay(day, locale)}{today ? `, ${t("today")}` : ""}</span>
              </th>
              <td className="py-2 @max-[15rem]:hidden" aria-hidden>
                <div className={"relative h-2 rounded-full bg-foreground/[0.07]"}>
                  {intervals.map(([start, end]) => (
                    <span key={start} className={cn("absolute inset-y-0 rounded-full", today ? "bg-foreground/60" : "bg-foreground/25")} style={{ insetInlineStart: at(start), width: `${position(end, scale) - position(start, scale)}%` }}>
                      {/* Green fills the bar once, from opening time, when the browser finds the shop open.
                          An animation, because the theme script cancels transitions while the page loads. */}
                      {today && confirmed && clock.minutes >= start && clock.minutes < end && <span className="day-bar-left absolute inset-0 rounded-full bg-brand" />}
                    </span>
                  ))}
                  {today && clock && clock.minutes >= scale.from && clock.minutes <= scale.to && (
                    <span data-now className="absolute -inset-y-1.5 w-0.5 rounded-full bg-foreground ring-2 ring-background" style={{ insetInlineStart: at(clock.minutes) }} />
                  )}
                </div>
              </td>
              <td className="tabular w-px whitespace-nowrap py-2 ps-4 text-end">
                {/* The hidden bold copy holds the width, so the bars stay still when today turns bold. */}
                {lines.map(line => <span key={line} data-text={line} className="block after:invisible after:block after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-text)]">{line}</span>)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table></div>
  );
}
