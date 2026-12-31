import {describe, expect, it} from 'vitest';
import {enrichmentProblems, holidayDays, storeFacts, worthEnriching, type Enrichment, type ListedStore} from '@/lib/enriched-store';

const store: ListedStore = {
  placeId: 'p', cid: '1', name: 'Corner Thrift', category: 'Thrift store', city: 'San Diego', region: 'California',
  location: {lat: 32.7, lon: -117.1}, openingHours: 'Mo-Su 09:00-21:00', rating: 4.8, reviewCount: 2227,
  description: 'Over 10,000 items stocked daily. Cash only.', reviewTopics: {'cash only': 47, 'helpful staff': 263, 'no dressing rooms': 2},
  attributes: {accessibility: ['has_wheelchair_accessible_entrance'], payments: ['pay_credit_card']},
};
const facts = storeFacts(store);
const good: Enrichment = {
  summary: 'A large secondhand shop in San Diego that puts out more than 10,000 items a day, from clothing to things for the home. Reviewers often describe the staff as helpful, and payment is in cash.',
  bestFor: [{label: 'Helpful staff', facts: ['topic1']}], goodToKnow: [{tip: 'Bring cash.', facts: ['owner', 'topic2']}],
  searchDescription: 'A large San Diego thrift store with new items every day, helpful staff and cash-only checkout.',
};

describe('store enrichment', () => {
  it('gives every fact an ID, strongest topic first', () => {
    expect(facts).toMatchObject({topic1: '263 reviews mention "helpful staff"', feature1: 'credit card'});
  });
  it('accepts text that stays inside the facts', () => expect(enrichmentProblems(good, facts)).toEqual([]));
  it('rejects invented numbers, unknown facts, hours and sales language', () => {
    expect(enrichmentProblems({...good, goodToKnow: [{tip: 'Up to 75% off.', facts: ['owner']}]}, facts)[0]).toContain('"75"');
    expect(enrichmentProblems({...good, goodToKnow: [{tip: 'Bring cash.', facts: ['topic9']}]}, facts)[0]).toContain('topic9');
    expect(enrichmentProblems({...good, goodToKnow: [{tip: 'It is open daily.', facts: ['owner']}]}, facts)[0]).toContain('hours');
    expect(enrichmentProblems({...good, searchDescription: 'A hidden gem.'}, facts)[0]).toContain('Sales');
  });
  it('marks the days that carry holiday hours', () => {
    // Read December 26, 2026: the next Thursday and Friday are New Year's Eve and Day.
    expect(holidayDays('2026-12-26 04:31:43 +00:00', 'America/Los_Angeles').sort()).toEqual([3, 4]);
    expect(holidayDays('2026-12-05 04:31:43 +00:00', 'America/Los_Angeles')).toEqual([]);
    expect(holidayDays('2026-12-26 04:31:43 +00:00', 'America/Los_Angeles', 'Mo-We 09:00-21:00; Th 09:00-18:00; Fr off; Sa-Su 09:00-21:00').sort()).toEqual([3, 4]);
    expect(holidayDays('2026-11-25 22:46:44 +00:00', 'America/Los_Angeles', 'Mo-Tu 10:00-19:00; We off; Th-Su 10:00-19:00')).toEqual([]);
    expect(holidayDays(undefined, 'America/Los_Angeles')).toEqual([]);
  });
  it('skips closed shops and thin listings', () => {
    expect(worthEnriching(store)).toBe(true);
    expect(worthEnriching({...store, status: 'closed_forever'})).toBe(false);
    expect(worthEnriching({...store, description: undefined, reviewTopics: {}})).toBe(false);
  });
});
