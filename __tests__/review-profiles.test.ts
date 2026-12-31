import {describe, expect, it} from 'vitest';
import {combinedRating, googleReviewsUrl} from '@/lib/review-profiles';

const on = (site: string, rating?: number, count?: number) => ({site, url: 'https://example.com', rating, count, checkedAt: '2026-12-31'});
describe('review profiles', () => {
  it('weighs every review the same', () => {
    const all = combinedRating([on('Google', 4.6, 180), on('Yelp', 4.1, 55), on('Instagram')])!;
    expect(all.rating).toBeCloseTo(4.483, 3);
    expect(all).toMatchObject({count: 235, sites: ['Google', 'Yelp']});
  });
  it('gives nothing when no site has ratings', () => {
    expect(combinedRating([])).toBeNull();
    expect(combinedRating([on('Instagram'), on('Yelp', 4.1, 0)])).toBeNull();
  });
  it('links to the reviews of one place', () => {
    expect(googleReviewsUrl('ChIJUXqeTUqr3oARVzjAsmMpvXI')).toBe('https://www.google.com/maps/place//data=!4m4!3m3!1s0x80deab4a4d9e7a51:0x72bd2963b2c03857!9m1!1b1');
    expect(googleReviewsUrl('odd')).toContain('place_id:odd');
  });
});
