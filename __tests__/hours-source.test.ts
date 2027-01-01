import {describe, expect, it} from 'vitest';
import {normalizeOsmHours, parseStoreHoursText} from '@/lib/hours-source';
import {parseHours, summarizeWeek} from '@/lib/hours';
import {formatPhone} from '@/lib/format';
import {storeSchema} from '@/lib/store-schema';
import type {ScoredStore} from '@/lib/types';

describe('OpenStreetMap hours', () => {
  it.each([
    ['Mo-Sa 09:00-21:00; Su 10:00-18:00', 'Mo-Sa 09:00-21:00; Su 10:00-18:00'],
    ['Mo-Fr 10:00-19:00; We 10:00-20:00; Sa,Su 10:00-17:00', 'Mo-Tu 10:00-19:00; We 10:00-20:00; Th-Fr 10:00-19:00; Sa-Su 10:00-17:00'],
    ['Mo-Sa,PH 9:00-20:00; Su off', 'Mo-Sa 09:00-20:00'],
    ['08:00-20:00; Dec 25 off', 'Mo-Su 08:00-20:00'],
  ])('reads %s', (input, expected) => expect(normalizeOsmHours(input)).toBe(expected));
  it.each(['24/7', 'by appointment', 'Mo-Su 09:00-18:00+', 'sunrise-sunset', 'Mo-Sa 09:00-21:00; Jun-Aug Su 10:00-12:00', 'Mo 21:00-09:00', 'Sa 09:00-12:00', 'Mo-Su 09:75-18:00', ''])('refuses %s', input => expect(normalizeOsmHours(input)).toBeUndefined());
});

describe('operator hours text', () => {
  it.each([
    ['Store & Donation Hours: Mon-Sat 9am-8pm | Sunday 10am-6pm', 'Mo-Sa 09:00-20:00; Su 10:00-18:00'],
    ['Store Hours: 9am-9pm Monday - Saturday | Donation Center Hours:  Monday - Saturday 10am - 7pm', 'Mo-Sa 09:00-21:00'],
    ['Monday-Friday 9:30 am to 5:30 pm Saturday 9:30 am to 4:00 pm', 'Mo-Fr 09:30-17:30; Sa 09:30-16:00'],
    ['Mon, Tues, Thurs, Fri: 10:00 AM -6:00 PM; Wed & Sat: 9:00 AM - 8:30 PM', 'Mo-Tu 10:00-18:00; We 09:00-20:30; Th-Fr 10:00-18:00; Sa 09:00-20:30'],
    ['Monday - Saturday 10 AM TO 6 PM. Closed Sunday', 'Mo-Sa 10:00-18:00'],
  ])('reads %s', (input, expected) => expect(parseStoreHoursText(input)).toBe(expected));
  it.each(['Call 1-800-SA-TRUCK for more information', 'This location is temporarily closed', '9:00am-9:00pm', 'Mon-Sat 9:00-5:00',
    'Donations Drop Off Open M-F  8:00 AM- 4:30 PM;; STORE open T-Sat 9:00 AM-5:00 PM', 'Mon-Sat 9am-5pm; Sat 10am-2pm'])('refuses %s', input => expect(parseStoreHoursText(input)).toBeUndefined());
});

it('writes a week on one line, the same everywhere', () => {
  const week = parseHours('Mo-Sa 09:00-20:30; Su 10:00-18:00')!;
  expect(summarizeWeek(week, 'en', 'Mon Tue Wed Thu Fri Sat Sun'.split(' '))).toBe('Mon–Sat 9 AM–8:30 PM, Sun 10 AM–6 PM');
  expect(summarizeWeek(week, 'es', 'lun mar mié jue vie sáb dom'.split(' '))).toBe('lun–sáb 9:00–20:30, dom 10:00–18:00');
  expect(summarizeWeek(parseHours('Mo-Sa 09:00-12:00')!, 'en', 'Mon Tue Wed Thu Fri Sat Sun'.split(' '), {closed: 'closed', allDay: 'all day'})).toBe('Mon–Sat 9 AM–12 PM, Sun closed');
});

it('formats US phone numbers and leaves others alone', () => {
  expect(formatPhone('+1 808-792-5100')).toBe('(808) 792-5100');
  expect(formatPhone('813.874.7077')).toBe('(813) 874-7077');
  expect(formatPhone('+44 20 7946 0000')).toBe('+44 20 7946 0000');
});

it('describes hours and phone in structured data only when known', () => {
  const store = {id: 'one', name: 'Goodwill', street: '1 Main St', locality: 'Tampa', region: 'FL', location: {lat: 27.9, lon: -82.4}, distanceMiles: 1, score: {total: null}} as ScoredStore;
  expect(storeSchema(store)).not.toHaveProperty('openingHoursSpecification');
  expect(storeSchema(store)).not.toHaveProperty('telephone');
  const known = storeSchema({...store, phone: '+1 813-555-0100', openingHours: 'Mo-Sa 09:00-21:00; Su 10:00-18:00'}, 'Goodwill, Tampa');
  expect(known).toMatchObject({name: 'Goodwill, Tampa', telephone: '+18135550100', url: 'https://www.thriftly.xyz/stores/goodwill-1-main-st-tampa-fl', brand: {name: 'Goodwill'}});
  expect(known.openingHoursSpecification).toEqual([
    {'@type': 'OpeningHoursSpecification', opens: '09:00', closes: '21:00', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']},
    {'@type': 'OpeningHoursSpecification', opens: '10:00', closes: '18:00', dayOfWeek: ['Sunday']},
  ]);
  expect(storeSchema({...store, website: 'https://example.org', openingHours: 'Mo-Sa 09:00-21:00'})).toMatchObject({sameAs: ['https://example.org/'],
    openingHoursSpecification: [{}, {opens: '00:00', closes: '00:00', dayOfWeek: ['Sunday']}]});
});
