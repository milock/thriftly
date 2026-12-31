import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {IntlMessageFormat} from 'intl-messageformat';
import {NOT_FOUND_CITIES} from '@/lib/not-found-cities';
import {locales} from '@/i18n/routing';
import {getCity} from '@/lib/cities';
import {allBundledStores} from '@/lib/locate';
import {hasNeighborhoodBaseline} from '@/lib/scoring';
import {measuredParts, SCORE_PARTS, scoreSpread} from '@/lib/score-parts';
import {computeVisitScore} from '@/lib/visit-score';

describe('the parts shown on the scoring page', () => {
  it('can give 100 points in all', () => {
    expect(SCORE_PARTS.reduce((sum, part) => sum + part.points, 0)).toBeCloseTo(100);
  });
  it('add up to the live score of every store whose parts are all known', () => {
    const known = allBundledStores().flatMap(store => { const parts = measuredParts(store.score); return parts ? [{store, parts}] : []; });
    expect(known.length).toBeGreaterThan(1000);
    // The published neighborhood figure is rounded to one decimal before it is weighted.
    for (const {store, parts} of known) expect(Math.abs(parts.reduce((sum, part) => sum + part.earned, 0) - store.score.total), store.id).toBeLessThan(0.06);
  });
  it('states the ends of the walkability scale that the score uses', () => {
    const {low, high} = SCORE_PARTS.find(part => part.key === 'walkability')!;
    const level = (walkability: number) => computeVisitScore({neighborhood: 50, googleRatings: null, walkability}).components.walkability.normalized;
    expect(level(low)).toBe(0);
    expect(level(high)).toBe(100);
  });
  it('leaves out a store with an unknown part', () => {
    const store = allBundledStores().find(item => hasNeighborhoodBaseline(item.score) && item.score.visit?.components.walkability.value === null)!;
    expect(measuredParts(store.score)).toBeNull();
  });
});

it('counts scores by step and finds the middle half', () => {
  const spread = scoreSpread([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 10);
  expect(spread).toEqual({count: 11, low: 20, high: 70, top: 90, bins: [1, 1, 1, 1, 1, 1, 1, 1, 1, 2]});
  expect(scoreSpread([]).count).toBe(0);
});

it('names real cities on the not-found page', () => {
  for (const [slug, name] of NOT_FOUND_CITIES) { const city = getCity(slug); expect(`${city?.city}, ${city?.state}`).toBe(name); }
});

describe('messages', () => {
  const load = (namespace: string, locale: string): Record<string, string> => JSON.parse(readFileSync(`messages/${namespace}/${locale}.json`, 'utf8'));
  const slots = (message: string) => [...new Set([...message.matchAll(/\{(\w+)(?=[},])|<(\w+)>/g)].map(match => match[1] ?? match[2]))].sort();
  it.each(['score', 'legal'])('%s has every key, slot and tag in every language', namespace => {
    const en = load(namespace, 'en');
    for (const locale of locales) {
      const catalog = load(namespace, locale);
      expect(Object.keys(catalog).sort(), locale).toEqual(Object.keys(en).sort());
      for (const [key, message] of Object.entries(catalog)) {
        expect(message.trim(), `${locale}:${key}`).not.toBe('');
        expect(slots(message), `${locale}:${key}`).toEqual(slots(en[key]));
        expect(() => new IntlMessageFormat(message, locale), `${locale}:${key}`).not.toThrow();
      }
    }
  });
});
