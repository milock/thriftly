import { afterEach, expect, it, vi } from 'vitest';
import { safeWebsiteUrl } from '@/lib/format';
import { GET } from '@/app/api/stores/route';
import { GET as shareImage } from '@/app/og/[...path]/route';
import { movedPage } from '@/lib/locate';
import { sitePage } from '@/lib/site-page';
import { assertRefreshQuality } from '@/lib/refresh-quality';

afterEach(() => vi.restoreAllMocks());
it.each(['javascript:alert(1)', 'data:text/html,test', '//evil.example', 'https://user:pass@example.com', 'https://example.com\n.bad'])('rejects unsafe website %s', (url) => {
  expect(safeWebsiteUrl(url)).toBeNull();
});
it('normalizes safe websites', () => {
  expect(safeWebsiteUrl('goodwill.org')).toBe('https://goodwill.org/');
  expect(safeWebsiteUrl('https://goodwill.org/a')).toBe('https://goodwill.org/a');
});
it('rejects partially numeric coordinates', async () => {
  expect((await GET(new Request('http://localhost/api/stores?lat=32junk&lon=-117'))).status).toBe(400);
});
it('rejects incomplete refreshes', () => {
  expect(() => assertRefreshQuality({previousCount:3000,count:2500,emptyStates:['CA'],failedCounties:[],scoredCount:2400,previousScoredCount:2900})).toThrow();
  expect(() => assertRefreshQuality({previousCount:3000,count:500,emptyStates:[],failedCounties:[],scoredCount:500,previousScoredCount:2900})).toThrow();
  expect(() => assertRefreshQuality({previousCount:3000,count:3000,emptyStates:[],failedCounties:['06073'],scoredCount:2900,previousScoredCount:2900})).toThrow();
  expect(() => assertRefreshQuality({previousCount:3000,count:3000,emptyStates:[],failedCounties:[],scoredCount:500,previousScoredCount:2900})).toThrow();
});
it('accepts a complete refresh', () => {
  expect(() => assertRefreshQuality({previousCount:3000,count:3010,emptyStates:[],failedCounties:[],scoredCount:2900,previousScoredCount:2900})).not.toThrow();
});
it('never sends more than one search area or 500 stores', async () => {
  const {stores} = await (await GET(new Request('http://localhost/api/stores?lat=39&lon=-98&radius=100000'))).json();
  expect(stores.length).toBeLessThanOrEqual(500);
  expect(Math.max(...stores.map((store: {distanceMiles: number}) => store.distanceMiles))).toBeLessThanOrEqual(100);
});
it('serves ordinary searches from the dataset without upstream calls', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  const r = await GET(new Request('http://localhost/api/stores?lat=32.7157&lon=-117.1611'));
  const data = await r.json();
  expect(r.status).toBe(200);
  expect(data.stores.length).toBeGreaterThan(0);
  expect(data.total).toBe(data.stores.length);
  expect(fetch).not.toHaveBeenCalled();
});
it('draws a share picture at one address only', async () => {
  const added = await shareImage(new Request('http://localhost/og/en.png?x=1'), {params: Promise.resolve({path: ['en.png']})});
  expect(added.status).toBe(308);
  expect(added.headers.get('location')).toBe('/og/en.png');
  expect(sitePage('/goodwill/state/florida')).not.toBeNull();
  expect(sitePage('/goodwill/state/florida/anything')).toBeNull();
});
it('moves no store to a name that every object has', () => {
  for (const slug of ['constructor', '__proto__', 'toString']) expect(movedPage(slug)).toBeUndefined();
});
