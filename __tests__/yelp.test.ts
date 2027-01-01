import {describe, expect, it, vi} from 'vitest';
import {yelpRating} from '../scripts/fetch-yelp.mjs';
import {toDetail, toSiteStore} from '@/lib/site-stores';
import {yelpUrl} from '@/lib/review-profiles';
import {computeThriftScore} from '@/lib/store-score';
import {storeMarkdown} from '@/lib/store-markdown';
import type {ListedStore} from '@/lib/enriched-store';

const shop = {name: 'Blue Door Thrift', street: '4927 Newport Ave', locality: 'San Diego', region: 'CA', zip: '92107', phone: '(619) 555-0146', reviewCount: 180};
const page = (title: string, description: string, value = 4.1, votes_count = 55, path = 'biz › blue-door-thrift') => ({type: 'organic', breadcrumb: `https://www.yelp.com › ${path}`, title, description, rating: {value, votes_count}});

describe('finding a store on Yelp', () => {
  it('takes the page with the same name and address or phone number', () => {
    expect(yelpRating(shop, [page('Blue Door Thrift - 4927 Newport Ave, San Diego, California', 'Fair prices.')])).toEqual({rating: 4.1, count: 55});
    expect(yelpRating(shop, [page('BLUE DOOR THRIFT - Updated December 2026', '(619) 555-0146, Mon - Closed')])).toEqual({rating: 4.1, count: 55});
  });
  it('leaves out other tenants, other towns, closed pages and lists', () => {
    expect(yelpRating(shop, [page('Newport Dental - 4927 Newport Ave, San Diego', '')])).toBeNull();
    expect(yelpRating(shop, [page('Blue Door Thrift - 4927 Newport Ave, Tulsa', '')])).toBeNull();
    expect(yelpRating(shop, [page('Blue Door Thrift - CLOSED', '4927 Newport Ave, San Diego')])).toBeNull();
    expect(yelpRating(shop, [page('Top 10 Best Thrift Stores near San Diego', 'Blue Door Thrift 4927 Newport Ave, San Diego', 4, 6826)])).toBeNull();
    expect(yelpRating(shop, [page('Thrift Store San Diego, CA 92107', 'Blue Door 4927 Newport Ave, San Diego', 4, 130)])).toBeNull();
  });
  it('leaves out the rating of a category, even when its text has the address of the store', () => {
    expect(yelpRating(shop, [page('Blue Door Thrift San Diego, CA - Last Updated December 2026', '4927 Newport Ave, San Diego, CA 92107. (619) 555-0146. Budget friendly.', 4, 501, 'Shopping')])).toBeNull();
  });
  it('needs the town for a local shop that is known by its name', () => {
    const local = {...shop, name: 'Blue Door Attic', local: true};
    expect(yelpRating(local, [page('Blue Door Attic', 'Fair prices.', 4.1, 55, 'biz › blue-door-attic-san-diego')])).toEqual({rating: 4.1, count: 55});
    expect(yelpRating(local, [page('Blue Door Attic', 'Fair prices.', 4.1, 55, 'biz › blue-door-attic-tulsa')])).toBeNull();
  });
  it('reads the rating of one store out of a list', () => {
    expect(yelpRating(shop, [page('Best Thrift Stores in San Diego', 'Red Roof 3.2 (12 reviews) 1 Main St, San Diego. Blue Door Thrift 4.1 (55 reviews) 4927 Newport Ave, San Diego, CA', 4, 900)])).toEqual({rating: 4.1, count: 55});
  });
  it('does not take the rating of the shop before it in a list', () => {
    const list = (words: string) => yelpRating(shop, [page('Thrift Stores San Diego, CA', words, 3.4, 1962)]);
    expect(list('Blue Door Two 4.3 (17 reviews) Thrift (619) 555-0199 … 4927 Newport Ave, San Diego, CA')).toBeNull();
    expect(list('Blue Door Two 4.3 (17 reviews) Thrift (619) 555-0199 4927 Newport Ave, San Diego, CA')).toBeNull();
  });
});

vi.mock('@/lib/locate', async load => ({...await load<object>(), storeDetail: () => ({ratedOn: {google: {rating: 4.6, count: 180}, yelp: {rating: 4.1, count: 55}}})}));

describe('ratings from two sites', () => {
  const listing = {cid: '1', placeId: 'x', name: 'Blue Door Thrift', category: 'Thrift store', street: '4927 Newport Ave', city: 'San Diego', region: 'California', zip: '92107', location: {lat: 32.7, lon: -117.1}, rating: 4.6, reviewCount: 180, ratingDistribution: {1: 5, 2: 3, 3: 10, 4: 23, 5: 139}, local: true} as unknown as ListedStore & {local: boolean};
  const yelp = {rating: 4.1, count: 55};
  it('shows one rating and keeps what each site says', () => {
    const store = toSiteStore(listing, {photo: false, yelp});
    expect(store).toMatchObject({rating: 4.5, reviewCount: 235});
    expect(toDetail(listing, undefined, undefined, yelp).ratedOn).toEqual({google: {rating: 4.6, count: 180}, yelp});
    expect(toSiteStore(listing, {photo: false})).toMatchObject({rating: 4.6, reviewCount: 180});
    const text = storeMarkdown(store, []);
    expect(text).toContain('All reviews: 4.5 out of 5 from 235 reviews');
    expect(text).toContain('Google: 4.6 out of 5 from 180 reviews');
    expect(text).toContain('Yelp: 4.1 out of 5 from 55 reviews');
  });
  it('lets the site with more ratings count for more in the score', () => {
    const points = (rating: number, count: number) => computeThriftScore({ratingDistribution: listing.ratingDistribution, yelp: {rating, count}}).parts.ratings.measured!;
    expect(points(2, 200)).toBeLessThan(points(2, 5));
    expect(points(2, 5)).toBeLessThan(computeThriftScore({ratingDistribution: listing.ratingDistribution}).parts.ratings.measured!);
  });
  it('links to the store at its address', () => {
    expect(yelpUrl(shop)).toBe('https://www.yelp.com/search?find_desc=Blue+Door+Thrift&find_loc=4927+Newport+Ave%2C+San+Diego%2C+CA+92107');
  });
});
