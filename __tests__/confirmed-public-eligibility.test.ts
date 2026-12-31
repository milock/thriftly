import {afterEach, describe, expect, it, vi} from 'vitest';
import {listingIdentityFingerprint} from '@/lib/google-place-registry';
import type {SourceStore} from '@/lib/types';
import {computeGoodsScore} from '@/lib/scoring';
const mocks = vi.hoisted(() => ({read: vi.fn()}));
vi.mock('node:fs', () => ({readFileSync: mocks.read}));
const first: SourceStore = {distanceMiles: 0, id: 'one', name: 'Goodwill', brandId: 'goodwill', street: '100 Main St', locality: 'San Diego', region: 'CA', facilityType: 'retail', location: {lat: 32.7, lon: -117.1}, score: computeGoodsScore({medianHomeValue: 500000, medianHouseholdIncome: 70000, medianGrossRent: 1700, pctBachelorsPlus: 50, tractCount: 2, population: 1000})};
const second = {...first, id: 'two', location: {lat: 32.71, lon: -117.1}};
function mockFiles(registry: unknown, stores: SourceStore[] = [first, second], corroborations?: unknown) {
  mocks.read.mockImplementation((path: string) => {
    if (corroborations && path.endsWith('store-corroborations.json')) return JSON.stringify(corroborations);
    if (path.endsWith('stores-us.json')) return JSON.stringify({stores});
    if (path.endsWith('google-place-ids.json')) {if (registry instanceof Error) throw registry; return JSON.stringify(registry);}
    throw new Error('Unexpected source');
  });
}
afterEach(() => {vi.restoreAllMocks(); vi.resetModules();});
describe('public registry gates', () => {
  it('publishes confirmed listings and keeps the rest as candidates', async () => {
    mockFiles({version: 1, records: [{storeId: 'one', placeId: 'ChIJconfirmed', identityFingerprint: listingIdentityFingerprint(first), checkedAt: '2026-11-06'}]});
    const locate = await import('@/lib/source-stores');
    expect(locate.allCandidateStores()).toHaveLength(2);
    expect(locate.sourceStores().open.map(store => store.id)).toEqual(['one']);
    expect(locate.sourceStores().open[0].googlePlaceId).toBe('ChIJconfirmed');
  });
  it('also publishes an unchanged listing that OpenStreetMap corroborates, without a Google identity', async () => {
    const corroboration = (store: SourceStore) => ({storeId: store.id, osmId: 'node/42', identityFingerprint: listingIdentityFingerprint(store), distanceMeters: 12, basis: 'osm-brand-nearby', checkedAt: '2026-11-16'});
    mockFiles({version: 1, records: [{storeId: 'one', placeId: 'ChIJconfirmed', identityFingerprint: listingIdentityFingerprint(first), checkedAt: '2026-11-06'}]}, [first, second], {version: 1, records: [corroboration(second)]});
    const locate = await import('@/lib/source-stores');
    expect(locate.sourceStores().open.map(store => [store.id, store.identityBasis, store.googlePlaceId])).toEqual([['one', 'google', 'ChIJconfirmed'], ['two', 'openstreetmap', undefined]]);
    vi.resetModules();
    mockFiles({version: 1, records: []}, [first, {...second, street: '200 Main St'}], {version: 1, records: [corroboration(second)]});
    expect((await import('@/lib/source-stores')).sourceStores().open).toEqual([]);
  });
  it('shows the operator hours first and matched OpenStreetMap hours second', async () => {
    const osmHours = 'Mo-Sa 09:00-20:00';
    const corroboration = (store: SourceStore) => ({storeId: store.id, osmId: `node/${store.id === 'one' ? 1 : 2}`, identityFingerprint: listingIdentityFingerprint(store), distanceMeters: 12, basis: 'osm-brand-nearby', checkedAt: '2026-11-16', openingHours: osmHours});
    const hours = async (stores: SourceStore[]) => {
      vi.resetModules();
      mockFiles({version: 1, records: []}, stores, {version: 1, records: stores.map(corroboration)});
      return (await import('@/lib/source-stores')).sourceStores().open.map(store => [store.openingHours, store.hoursSource]);
    };
    expect(await hours([first, {...second, openingHours: 'Mo-Su 10:00-18:00'}])).toEqual([[osmHours, 'openstreetmap'], ['Mo-Su 10:00-18:00', 'operator']]);
    expect(await hours([{...first, sourceTags: {storeHoursDescription: 'Store Hours: 9am-9pm Monday - Saturday'}}])).toEqual([['Mo-Sa 09:00-21:00', 'operator']]);
    expect(await hours([{...first, sourceTags: {storeHoursDescription: 'This location is temporarily closed'}}])).toEqual([[undefined, undefined]]);
  });
  it('fails closed without any network fallback when the registry is missing', async () => {
    mockFiles(new Error('missing'));
    const fetcher = vi.spyOn(globalThis, 'fetch');
    const locate = await import('@/lib/source-stores');
    expect(locate.sourceStores().open).toEqual([]);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
