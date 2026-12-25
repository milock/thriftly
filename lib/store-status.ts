import type {Store} from '@/lib/types';
import {isOpenNow, parseHours} from '@/lib/hours';

function easter(year: number): [number, number] {
  // Anonymous Gregorian algorithm.
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return [Math.floor(n / 31), (n % 31) + 1];
}

/**
 * Days when thrift stores commonly close or cut their hours. Weekly hours say nothing
 * about them, so "Open now" would be a guess. Uses the calendar date at the store.
 */
export function holidayHoursLikely(now: Date, timezone?: string): boolean {
  if (!timezone) return false;
  let year: number, month: number, day: number;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {timeZone: timezone, calendar: 'gregory', numberingSystem: 'latn', year: 'numeric', month: 'numeric', day: 'numeric'}).formatToParts(now);
    [year, month, day] = ['year', 'month', 'day'].map(type => Number(parts.find(part => part.type === type)?.value));
  } catch { return false; }
  if (['1/1', '7/4', '12/24', '12/25', '12/31'].includes(`${month}/${day}`)) return true;
  if (month === 11) {
    const firstWeekday = new Date(Date.UTC(year, 10, 1)).getUTCDay();
    return day === 1 + (4 - firstWeekday + 7) % 7 + 21;
  }
  const [easterMonth, easterDay] = easter(year);
  return month === easterMonth && day === easterDay;
}

/** Open, closed, or null when the weekly hours cannot answer for today. */
export function storeOpenNow(store: Store, now = new Date()): boolean | null {
  return holidayHoursLikely(now, store.timezone) ? null : isOpenNow(parseHours(store.openingHours), now, store.timezone);
}
