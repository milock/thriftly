import {describe, expect, it} from 'vitest';
import {byVisibility} from '../scripts/fetch-photos.mjs';

const store = (cid: string, total: number | null, more: object = {}) => ({cid, locality: 'Dallas', region: 'TX', reviewCount: 10, score: {total}, ...more});

describe('which stores get a photo first', () => {
  it('asks only about stores without a photo that can be looked up', () => {
    expect(byVisibility([store('1', 90, {photo: true}), store('2', 80), {...store('3', 70), cid: undefined}]).map(({cid}) => cid)).toEqual(['2']);
  });
  it('puts stores at the top of a ranking before the rest, and busy stores before quiet ones', () => {
    const crowd = Array.from({length: 300}, (_, i) => store(`t${i}`, 90 - i / 10, {photo: true}));
    const wanted = [store('quiet', 1, {reviewCount: 2}), store('busy', 1, {reviewCount: 900}), store('first', 99)];
    expect(byVisibility([...crowd, ...wanted]).map(({cid}) => cid)).toEqual(['first', 'busy', 'quiet']);
  });
  it('copes with stores that have no score or ratings', () => {
    expect(byVisibility([store('1', null, {reviewCount: undefined})])).toHaveLength(1);
  });
});
