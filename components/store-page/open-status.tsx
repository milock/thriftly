"use client";

import { useLocale, useTranslations } from "next-intl";
import { clockTime, openStatus, parseHours } from "@/lib/hours";
import { holidayHoursLikely } from "@/lib/store-status";
import { useCurrentMinute } from "./use-store-minute";

/** 2024-01-01 was a Monday, the first day of a parsed week. */
const dayName = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/** The one thing most visitors came for: can I go now, and until when. */
export function OpenStatus({ hours, timezone }: { hours?: string; timezone?: string }) {
  const t = useTranslations("store");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const week = parseHours(hours);
  if (!week) return <p className="text-lg text-muted-foreground">{ui("hoursNotListed")}</p>;
  // Keeps its place in the prerendered page; the hours chart carries the facts until then.
  if (!now) return <p className="min-h-7 text-lg" aria-hidden />;
  if (holidayHoursLikely(now, timezone)) return <p className="min-h-7 text-lg font-medium">{t("holiday")}</p>;
  const status = openStatus(week, now, timezone);
  if (!status) return <p className="min-h-7 text-lg" aria-hidden />;
  if (status.open) return <p data-open-status="open" className="min-h-7 text-lg font-medium text-brand">{status.closesAt === 1440 ? t("openUntilMidnight") : t("openUntil", { time: clockTime(status.closesAt, locale) })}</p>;
  const time = clockTime(status.opensAt, locale);
  return <p data-open-status="closed" className="min-h-7 text-lg font-medium">{status.inDays === 0 ? t("opensToday", { time }) : status.inDays === 1 ? t("opensTomorrow", { time }) : t("opensDay", { time, day: dayName(status.opensDay, locale) })}</p>;
}
