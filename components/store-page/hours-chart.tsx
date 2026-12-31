"use client";

import { useLocale, useTranslations } from "next-intl";
import { clockTime, parseHours, storeClock } from "@/lib/hours";
import { position, weekScale } from "@/lib/day-bar";
import { cn } from "@/lib/utils";
import { useCurrentMinute } from "@/lib/use-current-minute";

/**
 * The week drawn on one shared clock, so a short Sunday or a closed Wednesday shows at a
 * glance. Today's row is marked, with a line at the current time at the store.
 */
export function HoursChart({ hours, timezone }: { hours?: string; timezone?: string }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const week = parseHours(hours);
  if (!week) return null;
  const clock = now ? storeClock(now, timezone) : null;
  const scale = weekScale(week);
  const at = (minutes: number) => `${position(minutes, scale)}%`;
  const names = t("weekdaysShort").split(" ");
  return (
    <table className="w-full border-collapse text-sm" data-hours-chart>
      <caption className="sr-only">{t("weeklyHours")}</caption>
      <tbody>
        {week.map((intervals, day) => {
          const today = clock?.day === day;
          const text = !intervals.length ? t("closed")
            : intervals[0][0] === 0 && intervals[0][1] === 1440 ? t("allDay")
            : intervals.map(([start, end]) => `${clockTime(start, locale)}–${clockTime(end, locale)}`).join(", ");
          return (
            <tr key={day} aria-current={today ? "date" : undefined} className={today ? "font-semibold" : "text-muted-foreground"}>
              <th scope="row" className="w-11 py-2 pe-3 text-start font-[inherit]">{names[day]}</th>
              <td className="py-2" aria-hidden>
                <div className="relative h-2 rounded-full bg-muted">
                  {intervals.map(([start, end]) => (
                    <span key={start} className={cn("absolute inset-y-0 rounded-full", today ? "bg-brand" : "bg-foreground/25")} style={{ insetInlineStart: at(start), width: `${position(end, scale) - position(start, scale)}%` }} />
                  ))}
                  {today && clock && clock.minutes >= scale.from && clock.minutes <= scale.to && (
                    <span data-now className="absolute -inset-y-1.5 w-0.5 rounded-full bg-foreground ring-2 ring-background" style={{ insetInlineStart: at(clock.minutes) }} />
                  )}
                </div>
              </td>
              <td className="tabular w-px whitespace-nowrap py-2 ps-4 text-end">{text}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
