import {neverCloses, storeDay} from '@/lib/store-day';
import {parseHours, storeClock} from '@/lib/hours';

export type ListedHours = {
  hours?: string;
  timezone?: string;
  /** Days whose hours the listings database read in a holiday week, so they are not the usual ones. */
  holidays?: number[];
};

/**
 * What the listed hours can honestly say at this minute. The answer comes from storeDay, like the
 * day bar's, so a store page and a list never disagree: neither promises an opening on a holiday.
 */
export function listingStatus({ hours, timezone, holidays = [] }: ListedHours, now: Date) {
  const week = parseHours(hours), clock = storeClock(now, timezone);
  if (!week || !clock) return null;
  const { state, status } = storeDay(week, now, timezone);
  if (state === "holiday") return { kind: "holiday" } as const;
  if (holidays.includes(clock.day)) return { kind: "unconfirmed", day: clock.day } as const;
  if (!status) return { kind: "closed", next: null } as const;
  if (status.open) return { kind: "open", closesAt: status.closesAt, allDay: neverCloses(week) } as const;
  // The next opening is a guess when a day read in a holiday week lies before it, or is it.
  const guess = Array.from({ length: status.inDays }, (_, i) => (clock.day + i + 1) % 7).some(day => holidays.includes(day));
  return { kind: "closed", next: guess ? null : status } as const;
}
