import {describe, expect, it} from 'vitest';
import {storeDay} from '@/lib/store-day';
import {parseHours} from '@/lib/hours';
import {listingStatus} from '@/lib/listing-status';

const daily = {hours: 'Mo-Sa 09:00-21:00; Su 10:00-20:00', timezone: 'America/New_York'};
const at = (iso: string) => listingStatus(daily, new Date(iso));

describe('the open line on a store page', () => {
  it('says until when on an ordinary day', () => {
    expect(at('2027-01-13T19:00:00Z')).toMatchObject({kind: 'open', closesAt: 21 * 60});
    expect(at('2027-01-14T04:00:00Z')).toMatchObject({kind: 'closed', next: {inDays: 1, opensAt: 9 * 60}});
  });
  it('promises no opening time when the next opening falls on a holiday', () => {
    // 10 PM on December 30 in New York. The next opening would be New Year's Eve.
    expect(at('2026-12-31T03:00:00Z')).toEqual({kind: 'closed', next: null});
  });
  it('says nothing about open or closed on the holiday itself', () => {
    expect(at('2026-12-31T17:00:00Z')).toEqual({kind: 'holiday'});
  });
  it('agrees with the day bar at every hour around the holidays', () => {
    const week = parseHours(daily.hours)!;
    for (let hour = 0; hour < 24 * 14; hour++) {
      const now = new Date(Date.UTC(2026, 11, 22, hour)), bar = storeDay(week, now, daily.timezone), page = listingStatus(daily, now);
      if (bar.state === 'holiday') expect(page?.kind).toBe('holiday');
      else if (!bar.status) expect(page).toEqual({kind: 'closed', next: null});
      else expect(page?.kind).toBe(bar.status.open ? 'open' : 'closed');
    }
  });
  it('gives no answer for days the listing read in a holiday week', () => {
    expect(listingStatus({...daily, holidays: [2]}, new Date('2027-01-13T19:00:00Z'))).toEqual({kind: 'unconfirmed', day: 2});
    expect(listingStatus({...daily, holidays: [3]}, new Date('2027-01-14T04:00:00Z'))).toEqual({kind: 'closed', next: null});
  });
  it('gives no answer without hours', () => {
    expect(listingStatus({timezone: 'America/New_York'}, new Date('2027-01-13T19:00:00Z'))).toBeNull();
  });
});
