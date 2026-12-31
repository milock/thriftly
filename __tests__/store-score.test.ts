import {describe, expect, it} from 'vitest';
import {parseHours} from '@/lib/hours';
import {computeThriftScore, curved, PARTS, TYPICAL, type ScoreInput} from '@/lib/store-score';

const score = (input: ScoreInput) => computeThriftScore(input);
const rated = (...stars: number[]) => ({ratingDistribution: Object.fromEntries(stars.map((count, i) => [i + 1, count]))});
const FULL_WEEK = parseHours('Mo-Sa 09:00-20:00; Su 10:00-18:00');

describe('the Thrift score', () => {
  it('is the sum of its parts, and the weights add up to 1 with ratings the largest', () => {
    const {total, parts} = score({...rated(5, 5, 10, 30, 80), hours: FULL_WEEK, reviewTopics: {'friendly staff': 12}, category: 'Thrift store', additionalCategories: ['Used furniture store', 'Book store']});
    expect(Object.values(parts).reduce((sum, part) => sum + part.contribution, 0)).toBeCloseTo(total!);
    expect(Object.values(PARTS).reduce((sum, part) => sum + part.weight, 0)).toBeCloseTo(1);
    expect(Math.max(...Object.values(PARTS).map(part => part.weight))).toBe(PARTS.ratings.weight);
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThan(100);
  });
  it('gives a missing part a typical shop’s points', () => {
    const {parts, total, sortValue} = score({});
    for (const [key, part] of Object.entries(parts)) expect(part).toMatchObject({known: false, points: PARTS[key as keyof typeof PARTS].typical});
    expect(total).toBeNull();
    expect(sortValue).toBeCloseTo(TYPICAL);
  });
  it('needs five ratings before it shows a number', () => {
    expect(score(rated(0, 0, 0, 0, 4))).toMatchObject({total: null, facts: {ratingCount: 4}});
    expect(score(rated(0, 0, 0, 0, 5)).total).not.toBeNull();
  });
});

describe('ratings', () => {
  const points = (...stars: number[]) => score(rated(...stars)).parts.ratings.measured!;
  it('does not let a few perfect ratings beat a long, strong record', () => {
    expect(points(0, 0, 0, 0, 3)).toBeLessThan(points(40, 20, 40, 100, 1800));
    expect(points(0, 0, 0, 0, 100)).toBeGreaterThan(points(40, 20, 40, 100, 1800));
  });
  it('stays within 0 to 100 and ignores malformed counts', () => {
    expect(points(1e6)).toBe(0);
    expect(points(0, 0, 0, 0, 1e6)).toBeLessThanOrEqual(100);
    for (const bad of [-2, 1.5, NaN]) expect(score({ratingDistribution: {5: bad}})).toMatchObject({parts: {ratings: {known: false}}, facts: {average: null}});
  });
});

describe('what reviews mention', () => {
  const read = (reviewTopics: Record<string, number>, count = 100) => score({...rated(0, 0, 0, 0, count), reviewTopics});
  it('rewards praise, marks down complaints and leaves two-sided topics out', () => {
    expect(read({'friendly staff': 40, 'fair pricing': 5}).parts.reviews.measured).toBe(90);
    expect(read({'friendly staff': 40, rude: 6}).parts.reviews.measured).toBe(45);
    expect(read({cleanliness: 30, pricing: 9, shoes: 12}).parts.reviews.measured).toBe(60);
  });
  it('does not hold silence against a shop with few ratings', () => {
    expect(read({shoes: 3}, 12).parts.reviews).toMatchObject({known: false, points: PARTS.reviews.typical});
  });
  it('counts a theme once and ignores stray mentions', () => {
    expect(read({'helpful staff': 5, 'friendly staff': 8, stains: 2}).facts).toMatchObject({goodSigns: [{theme: 'staff', phrase: 'friendly staff', mentions: 8}], warnings: []});
    expect(read({rude: 9}, 2000).facts.warnings).toEqual([]);
  });
  it('understands "no" and keeps payment facts out of the score', () => {
    const {facts, parts} = read({'no smell': 5, 'cash only': 9, 'no dressing rooms': 4});
    expect(facts.warnings).toEqual([]);
    expect(facts.goodToKnow.map(sign => sign.theme)).toEqual(['payment', 'fittingRooms']);
    expect(parts.reviews.measured).toBe(60);
  });
});

describe('the other parts', () => {
  const part = (input: ScoreInput) => score(input).parts;
  it('grades staff and prices by praise against complaints', () => {
    const read = (reviewTopics: Record<string, number>) => part({...rated(0, 0, 0, 0, 100), reviewTopics});
    expect(read({'friendly staff': 20}).staff.measured).toBeGreaterThan(read({'friendly staff': 20, rude: 10}).staff.measured!);
    expect(read({overpriced: 20}).prices.measured).toBe(0);
    expect(read({'friendly staff': 20}).prices.known).toBe(false);
  });
  it('marks down many bad visits and rewards many ratings', () => {
    expect(part(rated(40, 0, 0, 0, 60)).steady.measured).toBeLessThan(part(rated(5, 0, 0, 0, 95)).steady.measured!);
    expect(part(rated(0, 0, 0, 0, 900)).popular.measured).toBeGreaterThan(part(rated(0, 0, 0, 0, 20)).popular.measured!);
  });
  it('reads access only where the listing answers it', () => {
    expect(part({}).access.known).toBe(false);
    expect(part({attributes: {accessibility: ['has_wheelchair_accessible_entrance', 'has_wheelchair_accessible_parking']}}).access.measured).toBe(100);
    expect(part({notOffered: {accessibility: ['has_wheelchair_accessible_entrance']}}).access.measured).toBe(0);
  });
  it('takes the neighborhood as given', () => expect(part({area: 80}).area).toMatchObject({known: true, measured: 80, weight: 0.1}));
});

describe('the national curve', () => {
  it('never gives a better shop fewer points, and stays within 0 to 100', () => {
    for (const key of Object.keys(PARTS) as (keyof typeof PARTS)[]) {
      const points = Array.from({length: 101}, (_, at) => curved(key, at));
      expect(points, key).toEqual(points.toSorted((a, b) => a - b));
      expect(points[0]).toBeGreaterThanOrEqual(0);
      expect(points[100]).toBeLessThanOrEqual(100);
    }
  });
});

describe('opening hours', () => {
  const read = (text: string, holidayDays?: number[]) => score({hours: parseHours(text), holidayDays});
  it('gives six days with a weekend day and an evening full points', () => {
    expect(read('Mo-Sa 09:00-20:00').parts.hours.measured).toBe(100);
    expect(read('Mo-Sa 10:00-17:00').parts.hours.measured).toBe(85);
    expect(read('We 10:00-14:00').parts.hours.measured).toBe(10);
  });
  it('does not read a holiday as a usual closing day', () => {
    const week = 'Mo-Th 09:00-21:00; Fr off; Sa-Su 09:00-21:00';
    expect(read(week).facts.daysOpen).toBe(6);
    expect(read(week, [4]).facts.daysOpen).toBe(7);
  });
  it('treats unlisted hours as unknown', () => {
    expect(score({hours: null})).toMatchObject({parts: {hours: {known: false}}, facts: {daysOpen: null, openEvenings: null}});
  });
});

describe('range of goods', () => {
  it('counts departments from categories and reviews', () => {
    const {facts, parts} = score({category: 'Thrift store', additionalCategories: ['Used furniture store'], reviewTopics: {books: 4, 'donating clothes': 3, jeans: 2}});
    expect(facts.departments).toEqual(['clothing', 'furniture', 'booksAndMedia']);
    expect(parts.range.measured).toBe(85);
  });
  it('does not mark a general thrift store down for an unknown range', () => {
    expect(score({category: 'Thrift store', reviewTopics: {jeans: 2}}).parts.range).toMatchObject({known: false, points: PARTS.range.typical});
    expect(score({category: 'Vintage clothing store'}).parts.range).toMatchObject({known: true, measured: 55});
  });
});
