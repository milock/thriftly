"use client";

import { useLocale, useTranslations } from "next-intl";
import { clockTime, openStatus, parseHours, storeClock } from "@/lib/hours";
import { holidayHoursLikely } from "@/lib/store-status";
import { cn } from "@/lib/utils";
import { useCurrentMinute } from "./use-store-minute";

// Open or closed for shops from the listings database. Unlike OpenStatus it knows which days
// carry a holiday's hours. English only, like the pages it serves; the strings move into
// messages/store when those pages are translated.
type Listing = { hours?: string; timezone?: string; holidays: number[] };

const dayName = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/** What the listed hours can honestly say at this minute. */
function read({ hours, timezone, holidays }: Listing, now: Date) {
  const week = parseHours(hours), clock = storeClock(now, timezone);
  if (!week || !clock) return null;
  if (holidayHoursLikely(now, timezone)) return { kind: "holiday" } as const;
  if (holidays.includes(clock.day)) return { kind: "unconfirmed", day: clock.day } as const;
  const status = openStatus(week, now, timezone);
  if (!status) return null;
  if (status.open) return { kind: "open", closesAt: status.closesAt, allDay: week[clock.day].some(([start, end]) => start === 0 && end === 1440) } as const;
  // The next opening is a guess when a day read in a holiday week lies before it, or is it.
  const guess = Array.from({ length: status.inDays }, (_, i) => (clock.day + i + 1) % 7).some(day => holidays.includes(day));
  return { kind: "closed", next: guess ? null : status } as const;
}

/** The line under the shop's name. Every wording fits one line on a phone, so nothing below it moves. */
export function ListingStatus({ hours, timezone, holidays, canAsk, className }: Listing & { canAsk: boolean; className?: string }) {
  const t = useTranslations("store");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  if (!parseHours(hours)) return <p className={cn("text-lg font-medium", className)}>{canAsk ? ui("hoursNotListed") : "Hours not listed"}</p>;
  const line = cn("min-h-7 text-xl font-semibold leading-7 tracking-[-0.015em] sm:min-h-8 sm:text-2xl sm:leading-8", className);
  const status = now ? read({ hours, timezone, holidays }, now) : null;
  // Keeps its place in the prerendered page; the week's hours carry the facts until then.
  if (!status) return <p className={line}><noscript>Hours are listed below</noscript></p>;
  const arrived = cn(line, "animate-in fade-in duration-200");
  if (status.kind === "holiday") return <p className={arrived}>{ui("holidayHours")}</p>;
  if (status.kind === "unconfirmed") return <p className={arrived}>{dayName(status.day, locale)} hours not confirmed</p>;
  if (status.kind === "open") return <p data-open-status="open" className={cn(arrived, "text-brand")}>{status.allDay ? ui("allDay") : status.closesAt === 1440 ? t("openUntilMidnight") : t("openUntil", { time: clockTime(status.closesAt, locale) })}</p>;
  const { next } = status;
  return <p data-open-status="closed" className={arrived}>{!next ? "Closed now" : `Closed until ${clockTime(next.opensAt, locale)}${next.inDays === 0 ? "" : next.inDays === 1 ? " tomorrow" : ` ${dayName(next.opensDay, locale)}`}`}</p>;
}

/** The same for a shop in a list. Says nothing when the hours cannot answer. */
export function NearbyStatus({ hours, timezone, holidays, className }: Listing & { className?: string }) {
  const t = useTranslations("store");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  if (!parseHours(hours)) return null;
  // A space holds the line until the browser knows the time.
  if (!now) return <span aria-hidden className={cn("block noscript:hidden", className)}>&nbsp;</span>;
  const status = read({ hours, timezone, holidays }, now);
  if (status?.kind === "open") return <span className={cn("block text-brand", className)}>{status.allDay ? ui("allDay") : status.closesAt === 1440 ? t("openUntilMidnight") : t("openUntil", { time: clockTime(status.closesAt, locale) })}</span>;
  if (status?.kind === "closed") return <span className={cn("block", className)}>{status.next?.inDays === 0 ? `Opens at ${clockTime(status.next.opensAt, locale)}` : "Closed now"}</span>;
  return null;
}
