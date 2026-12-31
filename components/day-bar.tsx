"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { dayScale, neverCloses, position, spanTimes, storeDay, usualDay, type StoreDay } from "@/lib/day-bar";
import { clockTime, parseHours, summarizeWeek, type Week } from "@/lib/hours";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";

/** 2024-01-01 was a Monday, the first day of a parsed week. */
const dayName = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/**
 * One store, today: the words ("Open until 9 PM") and the day drawn beside them. The
 * prerendered page shows the week in words and the usual day in grey, because it can be
 * days old. The browser fills in today, now and open. On a holiday it gives the usual hours
 * with a warning and claims nothing.
 *
 * - `row` for lists. The bar sits before the words when there is room, under them on a phone.
 * - `card` for one store with space around it. Adds today's opening and closing times.
 */
export function DayBar({ hours, timezone, size = "row", className }: {
  hours?: string;
  timezone?: string;
  size?: "row" | "card";
  className?: string;
}) {
  const t = useTranslations("ui");
  const now = useCurrentMinute();
  const week = parseHours(hours);
  if (!week) return <p data-day-bar="unknown" className={cn("type-support text-muted-foreground", className)}>{t("hoursNotListed")}</p>;
  const day = storeDay(week, now, timezone);
  // Without a time zone the week is already the final answer.
  const waiting = !now && !!timezone;
  return (
    <div data-day-bar={day.state} className={cn("@container", className)}>
      {size === "card"
        ? <><Words week={week} day={day} waiting={waiting} answers={!!timezone} letter={8} className="text-base" /><Track day={day} labels className="mt-3" /></>
        : <div className="flex flex-col-reverse gap-x-4 gap-y-2 @md:flex-row @md:items-center"><Track day={day} className="@md:w-36 @md:shrink-0" /><Words week={week} day={day} waiting={waiting} answers={!!timezone} letter={7.5} className="text-[0.9375rem]" /></div>}
    </div>
  );
}

/** From the first of these widths that fits the text, in px, one line is enough. */
const ONE_LINE: [number, string][] = [[256, "@3xs:min-h-0"], [288, "@2xs:min-h-0"], [320, "@xs:min-h-0"], [384, "@sm:min-h-0"]];

/**
 * The prerendered week and the answer that replaces it take the same room, so the page does
 * not move: `waiting` holds the week to one line, and where "Opens at 9 AM tomorrow" needs
 * two lines both keep two. `letter` is the average width of one. Without scripts no answer
 * comes, so the week is shown in full.
 */
function Words({ week, day: { state, spans, status }, waiting, answers, letter, className }: { week: Week; day: StoreDay; waiting: boolean; answers: boolean; letter: number; className: string }) {
  const t = useTranslations("ui");
  const store = useTranslations("store");
  const locale = useLocale();
  let text: ReactNode;
  if (state === "holiday") {
    const note = (chunks: ReactNode) => <span className="font-normal text-muted-foreground">{chunks}</span>;
    text = !spans.length ? t.rich("holidayUsuallyClosed", { note })
      : spans.some(([start, end]) => start === 0 && end === 1440) ? t.rich("holidayUsuallyAllDay", { note })
      : t.rich("holidayUsual", { hours: spanTimes(spans, locale), note });
  } else if (state === "usual") text = summarizeWeek(week, locale, t("weekdaysShort").split(" "), { closed: t("closedDay"), allDay: t("allDay") });
  else if (!status) text = t("closedNow");
  else if (status.open) text = neverCloses(week) ? t("allDay") : status.closesAt === 1440 ? store("openUntilMidnight") : store("openUntil", { time: clockTime(status.closesAt, locale) });
  else {
    const time = clockTime(status.opensAt, locale);
    text = status.inDays === 0 ? store("opensToday", { time }) : status.inDays === 1 ? store("opensTomorrow", { time }) : store("opensDay", { time, day: dayName(status.opensDay, locale) });
  }
  const opening = store("opensTomorrow", { time: clockTime(usualDay(week)[0][0], locale) }).length * letter;
  const room = answers && !locale.startsWith("zh") && cn("min-h-[2lh]", ONE_LINE.find(([width]) => width >= opening)?.[1]);
  return <p className={cn("min-w-0 leading-snug font-medium", state === "open" && "text-brand", waiting && "line-clamp-1 noscript:line-clamp-none", room, className)}>{text}</p>;
}

function Track({ day: { state, spans, now }, labels, className }: { day: StoreDay; labels?: boolean; className?: string }) {
  const locale = useLocale();
  const scale = dayScale(spans);
  const at = (minutes: number) => `${position(minutes, scale)}%`;
  const place = (start: number, end: number) => ({ insetInlineStart: at(start), insetInlineEnd: `${100 - position(end, scale)}%` });
  const nowShows = now !== null && now >= scale.from && now <= scale.to;
  const open = state === "open" ? spans.find(([start, end]) => now! >= start && now! < end) : undefined;
  const first = spans[0]?.[0], last = spans.at(-1)?.[1];
  return (
    <div aria-hidden className={className}>
      <div className={cn("relative rounded-full bg-track", labels ? "h-2.5" : "h-1.5")}>
        {spans.map(span => (
          <span key={span[0]} className={cn("absolute inset-y-0 rounded-full", span === open ? "bg-brand/35" : "bg-foreground/30")} style={place(...span)} />
        ))}
        {/* The time that is left, in full green. It draws once, from now to closing. */}
        {open && <span className="day-bar-left absolute inset-y-0 rounded-e-full bg-brand" style={place(now!, open[1])} />}
        {nowShows && <span data-now className={cn("absolute w-0.5 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px_var(--surface,var(--background))] rtl:translate-x-1/2", labels ? "-inset-y-1.5" : "-inset-y-1")} style={{ insetInlineStart: at(now) }} />}
      </div>
      {labels && (
        <div className="tabular relative mt-2 h-5 text-[0.8125rem] leading-5 whitespace-nowrap text-muted-foreground">
          {first !== undefined && last! - first < 1440 && (position(last!, scale) - position(first, scale) < 40
            // A short day has no room for a time at each end, so both go in one label.
            ? <span className="absolute" style={position(first, scale) < 60 ? { insetInlineStart: at(first) } : { insetInlineEnd: `${100 - position(last!, scale)}%` }}>{spanTimes([[first, last!]], locale)}</span>
            : <>
              <span className="absolute" style={{ insetInlineStart: at(first) }}>{clockTime(first, locale)}</span>
              <span className="absolute" style={{ insetInlineEnd: `${100 - position(last!, scale)}%` }}>{clockTime(last!, locale)}</span>
            </>)}
        </div>
      )}
    </div>
  );
}
