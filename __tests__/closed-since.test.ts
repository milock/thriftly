import {expect, it} from 'vitest';
import type {ListedStore} from '@/lib/enriched-store';
import {buildDatabase} from '@/lib/listing-database';
import {makeSiteStores} from '@/lib/site-stores';
import {storeSlug} from '@/lib/store-link';

const listing = (cid: string, name: string, street: string, more: Partial<ListedStore> = {}): ListedStore => ({
  cid, placeId: `place-${cid}`, name, category: 'Thrift store', street, city: 'Tulsa', region: 'Oklahoma', zip: '74103', location: {lat: 36.15, lon: -95.99},
  status: 'open', openingHours: 'Mo-Sa 09:00-17:00', rating: 4.5, reviewCount: 40, ...more,
});
const build = (...stores: ListedStore[]) => makeSiteStores({
  listings: new Map(stores.map(store => [store.cid, store])), database: buildDatabase(stores, [], new Map()), source: {open: [], closed: []}, summaries: new Map(), photos: new Set(),
}).site;

it('a store that closed after we listed it keeps a page at the same address, out of every list', () => {
  const before = build(listing('1', 'Blue Door Thrift', '10 Main St'));
  const after = build(listing('1', 'Blue Door Thrift', '10 Main St', {status: 'closed_forever', closedSince: '2027-01-01'}));
  expect(after.open).toHaveLength(0);
  expect(after.closed).toMatchObject([{closure: 'permanent'}]);
  expect(storeSlug(after.closed[0])).toBe(storeSlug(before.open[0]));
});

it('a store that was closed before we ever listed it gets no page', () => {
  expect(build(listing('1', 'Blue Door Thrift', '10 Main St', {status: 'closed_forever'})).closed).toHaveLength(0);
});
