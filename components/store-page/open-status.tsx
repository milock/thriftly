"use client";

import { useLocale } from "next-intl";
import { clockTime, openStatus, parseHours } from "@/lib/hours";
import { holidayHoursLikely } from "@/lib/store-status";
import { useCurrentMinute } from "./use-store-minute";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The one thing most visitors came for: can I go now, and until when. */
export function OpenStatus({ hours, timezone }: { hours?: string; timezone?: string }) {
  const locale = useLocale();
  const now = useCurrentMinute();
  const week = parseHours(hours);
  if (!week) return <p className="text-lg text-muted-foreground">Hours not listed. Call before you go.</p>;
  // Keeps its place in the prerendered page; the hours chart carries the facts until then.
  if (!now) return <p className="min-h-7 text-lg" aria-hidden />;
  if (holidayHoursLikely(now, timezone)) return <p className="min-h-7 text-lg font-medium">Holiday hours may differ today. Call before you go.</p>;
  const status = openStatus(week, now, timezone);
  if (!status) return <p className="min-h-7 text-lg" aria-hidden />;
  if (status.open) return <p data-open-status="open" className="min-h-7 text-lg font-medium text-brand">Open until {status.closesAt === 1440 ? "midnight" : clockTime(status.closesAt, locale)}</p>;
  const when = status.inDays === 0 ? "" : status.inDays === 1 ? " tomorrow" : ` on ${DAYS[status.opensDay]}`;
  return <p data-open-status="closed" className="min-h-7 text-lg font-medium">Closed now. Opens at {clockTime(status.opensAt, locale)}{when}</p>;
}
