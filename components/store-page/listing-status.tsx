"use client";

import { useLocale, useTranslations } from "next-intl";
import { clockTime, parseHours } from "@/lib/hours";
import { listingStatus, type ListedHours } from "@/lib/listing-status";
import { cn } from "@/lib/utils";
import { useCurrentMinute } from "./use-store-minute";

const dayName = (day: number, locale: string) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

/** The line under the shop's name. It is a little smaller on the narrowest phones, so that nearly every wording fits the one line held for it and nothing below moves. */
export function ListingStatus({ hours, timezone, holidays, canAsk, className }: ListedHours & { canAsk: boolean; className?: string }) {
  const t = useTranslations("store");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  if (!parseHours(hours)) return <p className={cn("text-lg font-medium", className)}>{canAsk ? ui("hoursNotListed") : t("hoursNotListed")}</p>;
  const line = cn("min-h-7 text-xl font-semibold leading-7 tracking-[-0.015em] max-[23rem]:text-lg max-[23rem]:leading-7 sm:min-h-8 sm:text-2xl sm:leading-8", className);
  const status = now ? listingStatus({ hours, timezone, holidays }, now) : null;
  // Keeps its place in the prerendered page; the week's hours carry the facts until then.
  if (!status) return <p className={line}><noscript>{t("hoursBelow")}</noscript></p>;
  const arrived = cn(line, "animate-in fade-in duration-base ease-out");
  if (status.kind === "holiday") return <p className={arrived}>{t("holidayToday")}</p>;
  if (status.kind === "unconfirmed") return <p className={arrived}>{t("dayUnconfirmed", { day: dayName(status.day, locale) })}</p>;
  if (status.kind === "open") return <p data-open-status="open" className={cn(arrived, "text-brand")}>{status.allDay ? ui("allDay") : status.closesAt === 1440 ? t("openUntilMidnight") : t("openUntil", { time: clockTime(status.closesAt, locale) })}</p>;
  const { next } = status, time = next && clockTime(next.opensAt, locale);
  return <p data-open-status="closed" className={arrived}>{!next ? ui("closedNow") : next.inDays === 0 ? t("closedUntil", { time: time! }) : next.inDays === 1 ? t("closedUntilTomorrow", { time: time! }) : t("closedUntilDay", { time: time!, day: dayName(next.opensDay, locale) })}</p>;
}

/** The same for a shop in a list. Says nothing when the hours cannot answer. */
export function NearbyStatus({ hours, timezone, holidays, className }: ListedHours & { className?: string }) {
  const t = useTranslations("store");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  if (!parseHours(hours)) return null;
  // A space holds the line until the browser knows the time.
  if (!now) return <span aria-hidden className={cn("block noscript:hidden", className)}>&nbsp;</span>;
  const status = listingStatus({ hours, timezone, holidays }, now);
  if (status?.kind === "open") return <span className={cn("block text-brand", className)}>{status.allDay ? ui("allDay") : status.closesAt === 1440 ? t("openUntilMidnight") : t("openUntil", { time: clockTime(status.closesAt, locale) })}</span>;
  if (status?.kind === "closed") return <span className={cn("block", className)}>{status.next?.inDays === 0 ? t("opensAt", { time: clockTime(status.next.opensAt, locale) }) : ui("closedNow")}</span>;
  return null;
}
