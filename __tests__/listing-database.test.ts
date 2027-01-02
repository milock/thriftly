import {describe, expect, it} from 'vitest';
import type {ListedStore} from '@/lib/enriched-store';
import {buildDatabase, matcher, mergeDuplicates, sellsSecondhand, shopVerdict, standing, streetKey} from '@/lib/listing-database';

const shop = (over: Partial<ListedStore> = {}) => ({cid: '1', placeId: 'p1', name: 'Goodwill', category: 'Thrift store', street: '10 Main Street', city: 'Town', zip: '90001', location: {lat: 34, lon: -118}, status: 'open', openingHours: 'Mo-Su 09:00-17:00', reviewCount: 40, ...over}) as ListedStore;

describe('store database', () => {
  it('tells shops from things that share their name or tick a box', () => {
    expect(shopVerdict(shop())).toBe('shop');
    expect(shopVerdict({name: "Anna's Attic Consignment Boutique", category: 'Clothing store', additionalCategories: ['Consignment shop']})).toBe('shop');
    expect(shopVerdict({name: 'Goodwill Store | Donation Center', category: 'Donations center', additionalCategories: ['Thrift store']})).toBe('shop');
    expect(shopVerdict({name: 'Launch Powersports', category: 'Motorcycle repair shop', additionalCategories: ['Consignment shop']})).toBe('not-a-shop');
    expect(shopVerdict({name: 'Goodwill Attended Donation Center', category: 'Thrift store'})).toBe('not-a-shop');
    expect(shopVerdict({name: 'Goodwill', category: 'Bus stop'})).toBe('not-a-shop');
    expect(shopVerdict({name: 'Goodwill', category: 'Discount store'})).toBe('shop');
    expect(shopVerdict({name: 'Goodwill Donation Center', category: 'Donations center'})).toBe('not-a-shop');
    expect(shopVerdict({name: 'FP Movement', category: "Women's clothing store", additionalCategories: ['Vintage clothing store']})).toBe('unclear');
  });
  it('adds an unclear shop only when its text or its visitors say the goods are secondhand', () => {
    const says = (over: Partial<ListedStore>) => sellsSecondhand(shop({category: 'Clothing store', name: 'Corner Shop', ...over}));
    expect(says({category: 'Home improvement store', name: 'Springfield Habitat ReStore'})).toBe(true);
    expect(says({reviewTopics: {'consignment store': 4}})).toBe(true);
    expect(says({description: 'We used to be a bakery.'})).toBe(false);
    expect(says({description: 'Gently used clothes.', reviewCount: 12})).toBe(false);
    // New clothes can look vintage. Two voices make it likely that they are.
    expect(says({description: 'Vintage denim.'})).toBe(false);
    expect(says({description: 'Vintage denim.', reviewTopics: {'vintage clothes': 9}})).toBe(true);
    expect(says({name: 'Free People', category: "Women's clothing store", description: 'Vintage looks.', reviewTopics: {'vintage style': 9}})).toBe(false);
    expect(says({category: 'Antique store', reviewTopics: {'vintage jewelry': 3}})).toBe(true);
    expect(says({category: 'Antique store'})).toBe(false);
    // A shelter that takes donations is not a shop.
    expect(says({category: 'Non-profit organization', description: 'Our thrift store funds us.', reviewTopics: {donations: 8}})).toBe(false);
    expect(says({category: 'Non-profit organization', reviewTopics: {'thrift store': 8}})).toBe(true);
    expect(says({category: 'Gift shop', description: 'Thrift finds.'})).toBe(false);
  });
  it('lists such a shop, and keeps the rest as unclear', () => {
    const unclear = {category: 'Antique store', additionalCategories: ['Consignment shop'], name: 'Old Mill Antiques'};
    const {stores, unclear: left} = buildDatabase([shop({...unclear, cid: '8', placeId: 'p8', street: '8 Mill St', reviewTopics: {'vintage lamps': 5}}), shop({...unclear, cid: '9', placeId: 'p9', name: 'Other Antiques', street: '9 Hill St'})], []);
    expect(stores.map(store => store.cid)).toEqual(['8']);
    expect(left.map(store => store.cid)).toEqual(['9']);
    const twice = buildDatabase([shop({name: 'Old Mill Thrift'}), shop({...unclear, cid: '8', placeId: 'p8', reviewCount: 900, reviewTopics: {'vintage lamps': 5}})], []);
    expect(twice.stores.map(store => store.cid)).toEqual(['1']);
  });
  it('needs a sign of life before it calls a listing open', () => {
    expect(standing(shop({status: 'closed_forever'}))).toBe('closed');
    expect(standing(shop({status: undefined, openingHours: undefined, reviewCount: 2}))).toBe('unproven');
    expect(standing(shop({street: 'Historic District'}))).toBe('unproven');
  });
  it('writes a street one way', () => {
    expect(streetKey('10 North Main Street, Suite 4')).toBe(streetKey('10 N. Main St #12'));
    expect(streetKey('Main Street')).toBeNull();
  });
  it('finds our store by Google ID, then by address, and never by brand and distance alone', () => {
    const find = matcher([shop(), shop({cid: '2', placeId: 'p2', street: '99 Other Rd'})]);
    const ours = {id: 'a', name: 'Goodwill', location: {lat: 34.001, lon: -118}};
    expect(find({...ours, placeId: 'p2'})).toMatchObject({how: 'google-id', listing: {cid: '2'}});
    expect(find({...ours, street: '10 Main St'})).toMatchObject({how: 'address', listing: {cid: '1'}});
    expect(find({...ours, street: '55 Elm St'})).toBeNull();
    expect(find({...ours, name: 'Savers', street: '10 Main St'})).toBeNull();
  });
  it('keeps one listing per shop', () => {
    expect(mergeDuplicates([shop(), shop({cid: '2', street: '10 Main St', reviewCount: 90}), shop({cid: '3', name: 'Savers'})]).map(x => x.cid)).toEqual(['2', '3']);
  });
  it('does not remove a store for a closed office, a wrong ID or an old listing at its door', () => {
    const dead = {status: 'closed_forever', street: '20 Main St'};
    const ours = [{id: 'x', name: 'Goodwill', street: '20 Main St', placeId: 'p2', location: {lat: 34, lon: -118}}];
    const outcome = (listings: ListedStore[], store = ours) => buildDatabase(listings, store).decisions[0].outcome;
    expect(outcome([shop({...dead, placeId: 'p2', name: 'Goodwill Career Center', category: 'Employment agency'})])).toBe('look-up');
    expect(outcome([shop({...dead, placeId: 'p2', street: '700 Desert Blvd'})])).toBe('look-up');
    expect(outcome([shop({...dead, placeId: 'p2'}), shop({cid: '9', placeId: 'p9', street: '20 Main Street'})])).toBe('look-up');
    expect(outcome([shop({...dead, placeId: 'p2'})])).toBe('remove-closed');
  });
  it('removes only what Google marks closed and asks about what is merely absent', () => {
    const {stores, decisions} = buildDatabase([shop(), shop({cid: '2', placeId: 'p2', status: 'closed_forever', street: '20 Main St'}), shop({cid: '3', placeId: 'p3', name: 'Corner Thrift', street: '30 Main St', website: 'https://corner.example'})], [
      {id: 'kept', name: 'Goodwill', placeId: 'p1', location: {lat: 34, lon: -118}},
      {id: 'closed', name: 'Goodwill', placeId: 'p2', street: '20 Main St', location: {lat: 34, lon: -118}},
      {id: 'absent', name: 'Goodwill', street: '1 Far Ave', location: {lat: 40, lon: -90}},
    ]);
    expect(decisions.map(d => d.outcome)).toEqual(['keep', 'remove-closed', 'look-up']);
    expect(stores.map(s => [s.cid, s.local, s.isNew])).toEqual([['1', false, false], ['3', true, true]]);
  });
  it('trusts a look-up that found the same brand, number and city', () => {
    const ours = {id: 'a', name: 'Goodwill', street: '680 C West Washington St', locality: 'Sequim', location: {lat: 48, lon: -123}};
    const found = shop({cid: '9', placeId: 'p9', name: 'SEQUIM GOODWILL STORE', street: '680 W Washington St', city: 'Sequim', location: {lat: 48.2, lon: -123.4}});
    const decide = (listing: ListedStore) => buildDatabase([listing], [ours], new Map([['a', listing]]));
    expect(decide(found).decisions[0]).toMatchObject({outcome: 'keep', how: 'looked-up'});
    expect(decide(found).stores[0].name).toBe('Sequim Goodwill Store');
    expect(decide({...found, status: 'closed_forever'}).decisions[0].outcome).toBe('remove-closed');
    expect(decide({...found, city: 'Tacoma'}).decisions[0].outcome).toBe('look-up');
    expect(decide({...found, street: '12 W Washington St'}).decisions[0].outcome).toBe('look-up');
  });
});
