import examples from '@/data/examples/enriched-stores.json';
import type {Enrichment, ListedStore} from '@/lib/enriched-store';
import type {ReviewProfile} from '@/lib/review-profiles';
import {fromSource, sourceLocalTest, toDetail, toSiteStore, type SiteStores, type StoreDetail, type StoreDetails} from '@/lib/site-stores';
import {sourceStores} from '@/lib/source-stores';
import type {ScoredStore} from '@/lib/types';

/**
 * Stand-in for the database where it cannot be read, such as GitHub's tests. Never used on Vercel.
 * The stores are the committed ones. `ratings` adds made-up ratings, the same in every run, so
 * that tests see scores; without it no store has any.
 */
export function sampleSite({ratings}: {ratings: boolean}): SiteStores & {details: StoreDetails} {
  const details: StoreDetails = {}, {open, closed} = sourceStores(), isLocal = sourceLocalTest(open);
  const convert = (store: (typeof open)[number]): ScoredStore => {
    const detail = ratings ? madeUp(store.id) : undefined;
    const {count = 0, average, ...facts} = detail ?? {};
    if (detail) details[store.id] = facts as StoreDetail;
    return {...fromSource(store, detail && {ratingDistribution: detail.ratingDistribution, reviewTopics: detail.reviewTopics, category: 'Thrift store'}), ...(isLocal(store) ? {local: true} : {}), ...(count ? {rating: average, reviewCount: count} : {}), ...(detail ? {category: 'Thrift store'} : {})};
  };
  const site = {updatedAt: '2026-01-01T00:00:00Z', open: open.map(convert), closed: closed.map(convert), unlisted: [], moved: {}, details};
  if (ratings) for (const {store: listing, local, text, reviewProfiles} of Object.values(examples as unknown as Record<string, {store: ListedStore; local: boolean; text?: Enrichment; reviewProfiles?: ReviewProfile[]}>)) {
    const on = reviewProfiles?.find(({site}) => site === 'Yelp'), yelp = on?.rating && on.count ? {rating: on.rating, count: on.count} : undefined;
    const store = toSiteStore({...listing, local}, {photo: false, yelp});
    details[store.id] = toDetail(listing, text, undefined, yelp);
    if (listing.status === 'closed_forever' || listing.status === 'temporarily_closed') site.closed.push({...store, closure: listing.status === 'closed_forever' ? 'permanent' : 'temporary'});
    else site.open.push(store);
  }
  if (ratings) { const store = toSiteStore({...ANTIQUES, local: true}, {photo: false}); details[store.id] = toDetail(ANTIQUES); site.open.push(store); }
  return site;
}

/** A made-up antique store, because the committed list has none and the filters need one of each kind. */
const ANTIQUES: ListedStore = {
  cid: '1000000000000000001', placeId: 'sample-antiques', name: 'Sample Antiques', category: 'Antique store', additionalCategories: ['Consignment shop'],
  street: '1 Sample Street', city: 'Denver', region: 'Colorado', zip: '80202', location: {lat: 39.7392, lon: -104.9903}, phone: '+13035550100',
  openingHours: 'Mo-Su 10:00-18:00', status: 'open', rating: 4.6, reviewCount: 120, ratingDistribution: {1: 3, 2: 2, 3: 7, 4: 20, 5: 88}, reviewTopics: {'vintage furniture': 9},
};

function madeUp(id: string) {
  let seed = 7;
  for (const letter of id) seed = Math.imul(seed, 31) + letter.charCodeAt(0) >>> 0;
  const next = () => (seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 1 >>> 0) / 2 ** 32;
  const count = next() < 0.06 ? 0 : Math.round(3 + next() ** 3 * 900), happy = 0.5 + next() * 0.4;
  const five = Math.round(count * happy), four = Math.round((count - five) * 0.5), three = Math.round((count - five - four) * 0.4), two = Math.round((count - five - four - three) * 0.4);
  const one = count - five - four - three - two;
  const topics = [['clothes', 0.2], ['friendly staff', 0.1], ['great prices', 0.08], ['furniture', 0.07], ['overpriced', 0.05], ['clean store', 0.05], ['books', 0.04]] as const;
  return {
    count, average: count ? Math.round((five * 5 + four * 4 + three * 3 + two * 2 + one) / count * 10) / 10 : undefined,
    ...(count ? {ratingDistribution: {1: one, 2: two, 3: three, 4: four, 5: five} as Record<string, number>} : {}),
    ...(count > 40 ? {reviewTopics: Object.fromEntries(topics.flatMap(([topic, share]) => next() < 0.7 ? [[topic, Math.max(2, Math.round(count * share * (0.5 + next())))]] : []))} : {}),
  };
}
