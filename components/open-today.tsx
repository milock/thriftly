"use client";

import { useLocale, useTranslations } from "next-intl";
import { neverCloses, spanTimes, storeDay, type StoreDay } from "@/lib/store-day";
import { clockTime, parseHours, summarizeWeek, type Week } from "@/lib/hours";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";

/** 2024-01-01 was a Monday, the first day of a parsed week. */
const dayName = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/**
 * Whether a store in a list is open, in words: "Open until 9 PM". The prerendered page can be
 * days old, so it has the week instead and the browser fills in today. On a holiday it gives
 * the usual hours with a warning and claims nothing.
 */
export function OpenToday({ hours, timezone, className }: { hours?: string; timezone?: string; className?: string }) {
  const t = useTranslations("ui");
  const now = useCurrentMinute();
  const say = useAnswer();
  const week = parseHours(hours), line = cn("text-[0.9375rem] leading-snug", className);
  if (!week) return <p data-open-today="unknown" className={cn(line, "text-muted-foreground")}>{t("hoursNotListed")}</p>;
  const day = storeDay(week, now, timezone);
  if (day.state === "holiday") {
    const [usual, warning] = say.holiday(day.spans).map(text => text.trim());
    return <p data-open-today="holiday" className={line}><span className="font-medium">{usual}</span> <span className="text-muted-foreground">{warning}</span></p>;
  }
  // One line until the browser answers, which is what the answer takes.
  const waiting = !now && !!timezone;
  return <p data-open-today={day.state} className={cn(line, "font-medium", day.state === "open" && "text-brand", waiting && "line-clamp-1 noscript:line-clamp-none")}>{say.today(week, day)}</p>;
}

function useAnswer() {
  const t = useTranslations("ui");
  const store = useTranslations("store");
  const locale = useLocale();
  return {
    /** The usual hours, and the warning that goes with them. */
    holiday(spans: StoreDay["spans"]): string[] {
      const note = (text: string) => `\n${text}`;
      return (!spans.length ? t.markup("holidayUsuallyClosed", { note })
        : spans.some(([start, end]) => start === 0 && end === 1440) ? t.markup("holidayUsuallyAllDay", { note })
        : t.markup("holidayUsual", { hours: spanTimes(spans, locale), note })).split("\n");
    },
    today(week: Week, { state, status }: StoreDay): string {
      if (state === "usual") return summarizeWeek(week, locale, t("weekdaysShort").split(" "), { closed: t("closedDay"), allDay: t("allDay") });
      if (!status) return t("closedNow");
      if (!status.open) {
        const time = clockTime(status.opensAt, locale);
        return status.inDays === 0 ? store("opensToday", { time }) : status.inDays === 1 ? store("opensTomorrow", { time }) : store("opensDay", { time, day: dayName(status.opensDay, locale) });
      }
      return neverCloses(week) ? t("allDay") : status.closesAt === 1440 ? store("openUntilMidnight") : store("openUntil", { time: clockTime(status.closesAt, locale) });
    },
  };
}
