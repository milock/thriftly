import {describe, expect, it} from 'vitest';
import {holidayHoursLikely, storeOpenNow} from '@/lib/store-status';
import type {Store} from '@/lib/types';

const store: Store = {id: 'one', name: 'Goodwill', location: {lat: 32.7, lon: -117.1}, openingHours: 'Mo-Su 09:00-21:00', timezone: 'America/Los_Angeles'};
const noon = (date: string) => new Date(`${date}T20:00:00Z`);

describe('open now', () => {
  it('answers on an ordinary day', () => {
    expect(storeOpenNow(store, noon('2026-12-22'))).toBe(true);
    expect(storeOpenNow(store, new Date('2026-12-22T08:00:00Z'))).toBe(false);
  });
  it.each(['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01', '2027-03-28', '2027-07-04', '2026-11-26', '2027-11-25', '2028-04-16'])('does not guess on %s', date => {
    expect(storeOpenNow(store, noon(date))).toBeNull();
  });
  it('uses the date at the store', () => {
    const lateChristmasInCalifornia = new Date('2026-12-26T06:00:00Z');
    expect(holidayHoursLikely(lateChristmasInCalifornia, 'America/Los_Angeles')).toBe(true);
    expect(holidayHoursLikely(lateChristmasInCalifornia, 'America/New_York')).toBe(false);
    expect(holidayHoursLikely(lateChristmasInCalifornia)).toBe(false);
  });
  it.each(['2026-11-19', '2027-03-27', '2026-12-26'])('treats %s as ordinary', date => expect(storeOpenNow(store, noon(date))).toBe(true));
});
