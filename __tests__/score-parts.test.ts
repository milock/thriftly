import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {IntlMessageFormat} from 'intl-messageformat';
import {NOT_FOUND_CITIES} from '@/lib/not-found-cities';
import {locales} from '@/i18n/routing';
import {getCity} from '@/lib/cities';
import {byScore, PART_KEYS, scoreRows, scoreSpread, shownScore} from '@/lib/score-view';
import {PARTS, type PartKey} from '@/lib/store-score';
import {allParts} from './helpers';

const known = (level: number): Record<PartKey, number | null> => allParts(level);
describe('the parts shown beside a score', () => {
  it('add up to the score shown, at any rounding', () => {
    for (let i = 0; i < 400; i++) {
      const parts = {...known(0), ...Object.fromEntries(PART_KEYS.map((key, at) => [key, (i + at) % 5 ? i * (3.1 + at * 2.3) % 100 : null]))};
      const total = PART_KEYS.reduce((sum, key) => sum + (parts[key] ?? PARTS[key].typical) * PARTS[key].weight, 0);
      const score = {total, sort: total, parts}, rows = scoreRows(score);
      expect(rows.reduce((sum, row) => sum + row.points, 0)).toBe(shownScore(score));
      expect(rows.every(row => row.points <= row.most)).toBe(true);
    }
  });
  it('can give 100 points in all, and says which parts are not known', () => {
    expect(scoreRows({total: 100, sort: 100, parts: known(100)}).map(row => row.points)).toEqual([30, 20, 10, 10, 5, 5, 5, 5, 5, 5]);
    expect(scoreRows({total: 70, sort: 70, parts: {...known(70), hours: null}}).filter(row => !row.known).map(row => row.key)).toEqual(['hours']);
    expect(shownScore({total: null, sort: 70, parts: known(70)})).toBeNull();
    const store = (total: number | null, distanceMiles: number) => ({score: {total, sort: total ?? 70, parts: known(70)}, distanceMiles});
    expect([store(null, 1), store(40, 9), store(80, 5), store(80, 2)].sort(byScore).map(({score, distanceMiles}) => [score.total, distanceMiles])).toEqual([[80, 2], [80, 5], [40, 9], [null, 1]]);
  });
});

it('counts scores by step and finds the middle half', () => {
  const spread = scoreSpread([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  expect(spread).toMatchObject({low: 20, high: 70});
  expect(spread.bins.reduce((sum, count) => sum + count, 0)).toBe(11);
  expect(scoreSpread([]).low).toBe(0);
});

it('names real cities on the not-found page', () => {
  for (const [slug, name] of NOT_FOUND_CITIES) { const city = getCity(slug); expect(`${city?.city}, ${city?.state}`).toBe(name); }
});

describe('messages', () => {
  const load = (namespace: string, locale: string): Record<string, string> => JSON.parse(readFileSync(`messages/${namespace}/${locale}.json`, 'utf8'));
  const slots = (message: string) => [...new Set([...message.matchAll(/\{(\w+)(?=[},])|<(\w+)>/g)].map(match => match[1] ?? match[2]))].sort();
  it.each(['score', 'legal', 'thrift'])('%s has every key, slot and tag in every language', namespace => {
    const en = load(namespace, 'en');
    for (const locale of locales) {
      const catalog = load(namespace, locale);
      expect(Object.keys(catalog).sort(), locale).toEqual(Object.keys(en).sort());
      for (const [key, message] of Object.entries(catalog)) {
        expect(message.trim(), `${locale}:${key}`).not.toBe('');
        // `count` only picks a plural form, which some languages do not have. `n` is the number shown.
        const shown = (text: string) => slots(text).filter((slot, _, all) => slot !== 'count' || !all.includes('n'));
        expect(shown(message), `${locale}:${key}`).toEqual(shown(en[key]));
        expect(() => new IntlMessageFormat(message, locale), `${locale}:${key}`).not.toThrow();
      }
    }
  });
});
