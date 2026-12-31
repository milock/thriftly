"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { dayScale, neverCloses, position, spanTimes, storeDay, type StoreDay } from "@/lib/day-bar";
import { clockTime, parseHours, summarizeWeek, type Interval, type Week } from "@/lib/hours";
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
 * - `row` for lists. The bar sits right under the words, and in a wide row at the end of
 *   their line. Either way the bars of a list start in the same place.
 * - `card` for one store with space around it. Adds today's opening and closing times.
 *
 * Every state takes the same height, so nothing moves when the browser answers. On a holiday
 * the warning shares the bar's place, or takes that of the times under it.
 */
export function DayBar({ hours, timezone, size = "row", className }: {
  hours?: string;
  timezone?: string;
  size?: "row" | "card";
  className?: string;
}) {
  const t = useTranslations("ui");
  const now = useCurrentMinute();
  const words = useWords();
  const week = parseHours(hours);
  if (!week) return <p data-day-bar="unknown" className={cn("type-support text-muted-foreground", className)}>{t("hoursNotListed")}</p>;
  const day = storeDay(week, now, timezone);
  const card = size === "card";
  // Without a time zone the week is already the final answer, so there is nothing to hold room for.
  const waiting = !now && !!timezone;
  const room = timezone ? roomFor(words.longest(week), card) : undefined;
  const font = cn("leading-snug font-medium", card ? "text-base" : "text-[0.9375rem]");
  const note = "text-[0.8125rem] font-normal text-muted-foreground";
  // Room that is not needed stays above the words, so the bar is always right under them.
  const box = cn("flex flex-col justify-end", font, room);
  let content: ReactNode;
  if (day.state === "holiday") {
    const [usual, warning] = words.holiday(day.spans);
    content = card
      ? <p className={font}><span className={box}>{usual}</span><Track day={day} card className="mt-3" /><span className={cn("mt-2 block min-h-5 leading-5", note)}>{warning}</span></p>
      : <p className={cn("@2xl:flex @2xl:items-center @2xl:gap-x-4", font)}>
        <span className={cn("@2xl:max-w-5/8", box)}>{usual}</span>
        <span className="flex h-4.5 items-center gap-3 @2xl:min-w-0 @2xl:flex-1">
          <Track day={day} className="flex-1 @max-2xs:hidden" />
          <span className={cn("shrink-0", note)}>{warning}</span>
        </span>
      </p>;
  } else {
    const text = <div className={cn(!card && "@2xl:w-5/8", box)}><p className={cn(day.state === "open" && "text-brand", waiting && "line-clamp-1 noscript:line-clamp-none")}>{words.answer(week, day)}</p></div>;
    content = card
      ? <>{text}<Track day={day} card className="mt-3" /><Times spans={day.spans} /></>
      : <div className="@2xl:flex @2xl:items-center @2xl:gap-x-4">
        {text}<span className="flex h-4.5 items-center @2xl:flex-1"><Track day={day} className="flex-1" /></span>
      </div>;
  }
  return <div data-day-bar={day.state} className={cn("@container", className)}>{content}</div>;
}

/** Everything a day bar can say, in the page's language. */
function useWords() {
  const t = useTranslations("ui");
  const store = useTranslations("store");
  const locale = useLocale();
  const opens = (time: number, inDays: number, day: number) => {
    const at = clockTime(time, locale);
    return inDays === 0 ? store("opensToday", { time: at }) : inDays === 1 ? store("opensTomorrow", { time: at }) : store("opensDay", { time: at, day: dayName(day, locale) });
  };
  /** The usual hours, and the warning that goes with them. */
  const holiday = (spans: readonly Interval[]): string[] => {
    const note = (text: string) => `\n${text}`;
    return (!spans.length ? t.markup("holidayUsuallyClosed", { note })
      : spans.some(([start, end]) => start === 0 && end === 1440) ? t.markup("holidayUsuallyAllDay", { note })
      : t.markup("holidayUsual", { hours: spanTimes(spans, locale), note })).split("\n");
  };
  return {
    holiday,
    answer(week: Week, { state, status }: StoreDay): string {
      if (state === "usual") return summarizeWeek(week, locale, t("weekdaysShort").split(" "), { closed: t("closedDay"), allDay: t("allDay") });
      if (!status) return t("closedNow");
      if (!status.open) return opens(status.opensAt, status.inDays, status.opensDay);
      return neverCloses(week) ? t("allDay") : status.closesAt === 1440 ? store("openUntilMidnight") : store("openUntil", { time: clockTime(status.closesAt, locale) });
    },
    /** About how wide the longest answer of the week is, in em. A letter is half as wide as a Chinese character, and a little less where measuring says so. */
    longest(week: Week): number {
      const width = locale === "ar" ? 0.455 : locale === "es" || locale === "vi" ? 0.485 : 0.52;
      const em = (text: string) => [...text].reduce((sum, letter) => sum + (letter > "\u2e7f" ? 1 : width), 0);
      return Math.max(...week.flatMap((spans, day) => {
        // Two closed days in a row are rare, so a closed day means "on Monday" at most.
        const closed = !week[(day + 6) % 7].length;
        return [em(holiday(spans)[0]), ...spans.slice(0, 1).map(([start]) => em(opens(start, closed ? 2 : 1, day)))];
      }));
    },
  };
}

/** For words this wide (in px), the container widths where one line is enough. From @2xl (672px) the words of a row get five eighths of it, which is 420px. */
const ONE_LINE: { row: [number, string][]; card: [number, string][] } = {
  row: [[216, "min-h-0"], [256, "@3xs:min-h-0"], [280, "@2xs:min-h-0"], [297, "@[18.6rem]:min-h-0"], [320, "@xs:min-h-0"], [356, "@[22.25rem]:min-h-0"], [420, "@[26.25rem]:min-h-0"]],
  card: [[200, "min-h-0"], [256, "@3xs:min-h-0"], [288, "@2xs:min-h-0"], [320, "@xs:min-h-0"], [384, "@sm:min-h-0"]],
};

/** Room for two lines where the longest answer needs them, and for one everywhere else. */
function roomFor(em: number, card: boolean): string {
  const px = em * (card ? 16 : 15);
  return cn("min-h-[2lh]", ONE_LINE[card ? "card" : "row"].find(([width]) => width >= px)?.[1]);
}

function Track({ day: { state, spans, now }, card, className }: { day: StoreDay; card?: boolean; className?: string }) {
  const scale = dayScale(spans);
  const at = (minutes: number) => `${position(minutes, scale)}%`;
  const place = (start: number, end: number) => ({ insetInlineStart: at(start), insetInlineEnd: `${100 - position(end, scale)}%` });
  const nowShows = now !== null && now >= scale.from && now <= scale.to;
  const open = state === "open" ? spans.find(([start, end]) => now! >= start && now! < end) : undefined;
  return (
    <span aria-hidden className={cn("relative block rounded-full bg-track", card ? "h-2.5" : "h-1.5", className)}>
      {spans.map(span => (
        <span key={span[0]} className={cn("absolute inset-y-0 rounded-full", span === open ? "bg-brand/35" : "bg-foreground/30")} style={place(...span)} />
      ))}
      {/* The time that is left, in full green. It draws once, from now to closing. */}
      {open && <span className="day-bar-left absolute inset-y-0 rounded-e-full bg-brand" style={place(now!, open[1])} />}
      {nowShows && <span data-now className={cn("absolute w-0.5 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px_var(--surface,var(--background))] rtl:translate-x-1/2", card ? "-inset-y-1.5" : "-inset-y-1")} style={{ insetInlineStart: at(now) }} />}
    </span>
  );
}

/** Today's opening and closing times, under a card's bar. */
function Times({ spans }: { spans: readonly Interval[] }) {
  const locale = useLocale();
  const scale = dayScale(spans);
  const start = (minutes: number) => ({ insetInlineStart: `${position(minutes, scale)}%` });
  const end = (minutes: number) => ({ insetInlineEnd: `${100 - position(minutes, scale)}%` });
  const first = spans[0]?.[0], last = spans.at(-1)?.[1];
  return (
    <div aria-hidden className="tabular relative mt-2 h-5 text-[0.8125rem] leading-5 whitespace-nowrap text-muted-foreground">
      {first !== undefined && last! - first < 1440 && (position(last!, scale) - position(first, scale) < 40
        // A short day has no room for a time at each end, so both go in one label.
        ? <span className="absolute" style={position(first, scale) < 60 ? start(first) : end(last!)}>{spanTimes([[first, last!]], locale)}</span>
        : <>
          <span className="absolute" style={start(first)}>{clockTime(first, locale)}</span>
          <span className="absolute" style={end(last!)}>{clockTime(last!, locale)}</span>
        </>)}
    </div>
  );
}
