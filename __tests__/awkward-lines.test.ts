import {describe, expect, it} from 'vitest';
import {awkwardLines} from '../scripts/enrich-stores';
import type {Enrichment} from '../lib/enriched-store';

const text = (reviews: string): Enrichment => ({summary: 'Vintage clothing from the 1980s, mostly T-shirts and hats.', reviews, goodToKnow: [], ownerSays: 'open', searchDescription: 'Vintage clothing in Reno, with a cash only counter.'});

describe('awkward lines in store summaries', () => {
  it.each(['Some reviewers mention parking, but the counts are small.', 'The owner says new items arrive often.', 'Only a few reviews mention the staff.'])('rejects %s', line => {
    expect(awkwardLines(text(line))).toHaveLength(1);
  });
  it.each(['Long lines and prices come up most often. Some reviewers also mention the jewelry counter.', 'About one in four ratings is 1 or 2 stars.'])('keeps %s', line => {
    expect(awkwardLines(text(line))).toEqual([]);
  });
});
