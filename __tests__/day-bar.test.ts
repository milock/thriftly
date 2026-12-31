import {describe, expect, it, vi} from 'vitest';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NextIntlClientProvider} from 'next-intl';
import {readFileSync} from 'node:fs';
import {DayBar} from '@/components/day-bar';
import * as clock from '@/lib/use-current-minute';
import {dayScale, neverCloses, position, spanTimes, storeDay, usualDay, weekScale} from '@/lib/day-bar';
import {parseHours, type Week} from '@/lib/hours';

const zone = 'America/New_York';
const week = parseHours('Mo-Tu 09:00-21:00; Th-Sa 09:00-21:00; Su 10:00-18:00')!;
// 2027-01-13 is an ordinary Wednesday, when this store is closed. New York is UTC-5.
const thursday = (time: string) => new Date(`2027-01-14T${time}:00-05:00`);

describe('scale', () => {
  it('is shared, so times line up from store to store', () => {
    expect(dayScale([[540, 1260]])).toEqual(dayScale([[600, 1080]]));
    expect(dayScale([])).toEqual({from: 360, to: 1380});
  });
  it('widens only for a day that runs outside it', () => {
    expect(dayScale([[0, 1440]])).toEqual({from: 0, to: 1440});
    expect(dayScale([[300, 600]])).toEqual({from: 300, to: 1380});
  });
  it('leaves an hour either side of a week, inside one day', () => {
    expect(weekScale(week)).toEqual({from: 480, to: 1320});
    expect(weekScale(parseHours('24/7')!)).toEqual({from: 0, to: 1440});
  });
  it('places times in percent', () => {
    expect(position(360, {from: 360, to: 1380})).toBe(0);
    expect(position(870, {from: 360, to: 1380})).toBe(50);
  });
});

describe('store day', () => {
  it('claims nothing about today without a clock or a time zone', () => {
    const usual = {state: 'usual', spans: [[540, 1260]], now: null, status: null};
    expect(storeDay(week, null, zone)).toEqual(usual);
    expect(storeDay(week, thursday('12:00'))).toEqual(usual);
    expect(storeDay(week, thursday('12:00'), 'Not/AZone')).toEqual(usual);
    expect(usualDay(week)).toEqual([[540, 1260]]);
  });
  it('is open from the opening minute to the minute before closing', () => {
    expect(storeDay(week, thursday('08:59'), zone).state).toBe('closed');
    expect(storeDay(week, thursday('09:00'), zone)).toMatchObject({state: 'open', now: 540, status: {closesAt: 1260}});
    expect(storeDay(week, thursday('20:59'), zone).state).toBe('open');
    expect(storeDay(week, thursday('21:00'), zone).state).toBe('closed');
  });
  it('shows an empty day when the store is closed today', () => {
    expect(storeDay(week, new Date('2027-01-13T19:00:00Z'), zone)).toMatchObject({state: 'closed', spans: [], status: {opensAt: 540, inDays: 1}});
  });
  it('handles a midday break', () => {
    const split = parseHours('Mo-Su 09:00-12:00,14:00-18:00')!;
    expect(storeDay(split, thursday('13:00'), zone)).toMatchObject({state: 'closed', spans: [[540, 720], [840, 1080]], status: {opensAt: 840, inDays: 0}});
    expect(storeDay(split, thursday('15:00'), zone)).toMatchObject({state: 'open', status: {closesAt: 1080}});
  });
  it('carries a night past midnight into the next day', () => {
    const late = parseHours('Th 18:00-24:00; Fr 00:00-02:00')!;
    expect(storeDay(late, thursday('23:00'), zone).status).toEqual({open: true, closesAt: 120});
    expect(storeDay(parseHours('Th 18:00-24:00')!, thursday('23:00'), zone).status).toEqual({open: true, closesAt: 1440});
  });
  it('knows a store that never closes', () => {
    expect(neverCloses(parseHours('24/7')!)).toBe(true);
    expect(neverCloses(week)).toBe(false);
    expect(storeDay(parseHours('24/7')!, thursday('03:00'), zone).state).toBe('open');
  });
  it('does not say open or promise an opening on a holiday', () => {
    expect(storeDay(week, new Date('2026-12-31T17:00:00Z'), zone)).toMatchObject({state: 'holiday', status: null, now: 720});
    // The night before Thanksgiving 2027, with Thursday hours on file.
    expect(storeDay(week, new Date('2027-11-25T02:30:00Z'), zone)).toMatchObject({state: 'closed', status: null});
  });
});

describe('day bar', () => {
  const messages = Object.fromEntries(['ui', 'store'].map(name => [name, JSON.parse(readFileSync(`messages/${name}/en.json`, 'utf8'))]));
  const provider = {locale: 'en', messages, timeZone: 'UTC'} as Parameters<typeof NextIntlClientProvider>[0];
  const render = (hours?: string, now: Date | null = null, props = {}) => {
    const mock = vi.spyOn(clock, 'useCurrentMinute').mockReturnValue(now);
    const html = renderToStaticMarkup(createElement(NextIntlClientProvider, provider, createElement(DayBar, {hours, timezone: zone, ...props})));
    mock.mockRestore();
    return html;
  };
  const words = (...args: Parameters<typeof render>) => [...render(...args).match(/<p[^>]*>.*?<\/p>/)![0].matchAll(/>([^<]+)/g)].map(([, text]) => text).join('');
  it('gives the week in words and the usual day in grey', () => {
    const html = render('Mo-Sa 09:00-21:00; Su 10:00-18:00');
    expect(html).toContain('Mon–Sat 9 AM–9 PM, Sun 10 AM–6 PM');
    expect(html).toContain('data-day-bar="usual"');
    expect(html).not.toMatch(/bg-brand|data-now|Open until|Closed now/);
  });
  it('gives the usual hours on a holiday, and opens nothing', () => {
    const eve = new Date('2026-12-31T19:00:00Z');
    expect(words('Mo-Sa 09:00-21:00', eve)).toBe('Usually 9 AM–9 PM. Holiday hours may differ');
    expect(words('Fr-Su 10:00-17:00', eve)).toBe('Usually closed today. Holiday hours may differ');
    expect(words('24/7', eve)).toBe('Usually open 24 hours. Holiday hours may differ');
    expect(render('Mo-Sa 09:00-21:00', eve)).not.toContain('bg-brand');
  });
  it('still says closed the night before a holiday, without a time for tomorrow', () => {
    expect(words('Mo-Sa 09:00-21:00', new Date('2026-12-31T03:00:00Z'))).toBe('Closed now');
  });
  it('puts both times of a short day in one label', () => {
    expect(spanTimes([[540, 720], [780, 1080]], 'en')).toBe('9 AM–12 PM & 1 PM–6 PM');
    expect(render('Mo-Su 16:00-20:00', thursday('12:00'), {size: 'card'})).toContain('4 PM–8 PM');
    expect(render('Mo-Su 09:00-21:00', thursday('12:00'), {size: 'card'})).not.toContain('9 AM–9 PM');
  });
  it('draws no bar when the hours are unknown', () => {
    const html = render('call us');
    expect(html).toContain('Hours not listed');
    expect(html).not.toContain('bg-track');
  });
});

// Keeps the type honest: a week always has seven days.
const empty: Week = [[], [], [], [], [], [], []];
it('has no usual day for a week without hours', () => expect(usualDay(empty)).toEqual([]));
