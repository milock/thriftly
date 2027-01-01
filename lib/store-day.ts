import {clockTime, openStatus, storeClock, type Interval, type OpenStatus, type Week} from '@/lib/hours';
import {holidayHoursLikely} from '@/lib/store-status';

/** The part of the day a chart draws, in minutes from midnight. */
export type Scale = {from: number; to: number};

/** An hour of quiet either side of the week's longest day, kept inside one calendar day. */
export function weekScale(week: Week): Scale {
  const spans = week.flat();
  return {
    from: Math.max(0, Math.floor(Math.min(...spans.map(([start]) => start)) / 60) * 60 - 60),
    to: Math.min(1440, Math.ceil(Math.max(...spans.map(([, end]) => end)) / 60) * 60 + 60),
  };
}

/** How far along the chart a time falls, in percent. */
export function position(minutes: number, {from, to}: Scale): number {
  return ((minutes - from) / (to - from)) * 100;
}

const sameDay = (a: readonly Interval[], b: readonly Interval[]) => a.length === b.length && a.every(([start, end], i) => start === b[i][0] && end === b[i][1]);

/** The hours the store keeps on most of its open days. Ties go to the earlier day. */
export function usualDay(week: Week): Interval[] {
  const open = week.filter(day => day.length);
  let best: Interval[] = [], most = 0;
  for (const day of open) {
    const count = open.filter(other => sameDay(day, other)).length;
    if (count > most) [best, most] = [day, count];
  }
  return best;
}

export type StoreDay = {
  /** "usual" says nothing about today: the prerendered page, or a store with no time zone. */
  state: 'usual' | 'open' | 'closed' | 'holiday';
  spans: Interval[];
  /** Minutes past midnight at the store, or null while that is unknown. */
  now: number | null;
  /** When the store next closes or opens. Null when the weekly hours cannot say: on a holiday, before one, or without a clock. */
  status: OpenStatus | null;
};

/** What a store does today. Pass null for now while prerendering. */
export function storeDay(week: Week, now: Date | null, timezone?: string): StoreDay {
  const clock = now && storeClock(now, timezone);
  if (!clock) return {state: 'usual', spans: usualDay(week), now: null, status: null};
  const spans = week[clock.day];
  if (holidayHoursLikely(now, timezone)) return {state: 'holiday', spans, now: clock.minutes, status: null};
  const status = openStatus(week, now, timezone);
  if (!status?.open) {
    // "Opens at 9 AM tomorrow" is a promise the weekly hours cannot make about Thanksgiving.
    const opensOnHoliday = status && holidayHoursLikely(new Date(now.getTime() + status.inDays * 86_400_000), timezone);
    return {state: 'closed', spans, now: clock.minutes, status: opensOnHoliday ? null : status};
  }
  // A shop listed until midnight that opens again at 0:00 has not closed in between.
  const after = status.closesAt === 1440 ? week[(clock.day + 1) % 7].find(([start]) => start === 0) : undefined;
  return {state: 'open', spans, now: clock.minutes, status: {open: true, closesAt: after && after[1] < 1440 ? after[1] : status.closesAt}};
}

/** "9 AM–12 PM & 1 PM–6 PM" */
export function spanTimes(spans: readonly Interval[], locale: string): string {
  return spans.map(([start, end]) => `${clockTime(start, locale)}–${clockTime(end, locale)}`).join(' & ');
}

/** Open around the clock on every day. */
export function neverCloses(week: Week): boolean {
  return week.every(day => day.some(([start, end]) => start === 0 && end === 1440));
}
