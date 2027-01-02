import {readFileSync} from 'node:fs';
import {createTranslator} from 'next-intl';
import {describe, expect, it, vi} from 'vitest';
import {locales} from '@/i18n/routing';
import {parseRanking, rankingPath, USUAL_RATINGS} from '@/lib/ranking-query';
import {rankedOn, rankStores} from '@/lib/rankings';

// The public list has no ratings, so give each store some. Every seventh has too few for a score.
vi.mock('@/lib/locate', async original => {
  const real = await original<typeof import('@/lib/locate')>();
  const stores = real.allBundledStores().map((store, i) => {
    const total = i % 7 ? 30 + (i * 37) % 60 : null, part = i % 5 ? (i * 53) % 100 : null;
    return {...store, category: i % 11 ? 'Thrift store' : 'Antique store', reviewCount: i % 7 ? 5 + (i * 13) % 300 : 3, rating: 4, score: {...store.score, total, sort: total ?? 65, parts: {...store.score.parts, reviews: part, area: part}}};
  });
  return {...real, allBundledStores: () => stores};
});

const order = (values: number[], lowest: boolean) => values.every((value, i) => !i || (lowest ? value >= values[i - 1] : value <= values[i - 1]));

describe('rankings', () => {
  it('reads an address and writes the same one, without defaults or anything unknown', () => {
    for (const path of ['/rankings', '/rankings/texas?order=lowest&city=austin-tx&area=east-austin&shop=local&type=vintage&by=staff&ratings=100&show=100']) {
      const url = new URL(path, 'https://x.test');
      expect(rankingPath(parseRanking(Object.fromEntries(url.searchParams), url.pathname.split('/')[2]))).toBe(path);
    }
    expect(rankingPath(parseRanking({order: 'x', city: 'austin-tx', shop: 'nope', type: ['vintage'], by: '__proto__', ratings: '7', show: '1e9'}))).toBe('/rankings?show=200');
    expect(rankingPath(parseRanking({show: '-5', city: '../x'}, 'texas'))).toBe('/rankings/texas');
  });

  it('puts the best first, or the worst, and leaves out stores with too few ratings', () => {
    for (const lowest of [false, true]) for (const by of ['score', 'reviews', 'area'] as const) {
      const query = {...parseRanking({}), lowest, by}, stores = rankStores(query);
      expect(stores.length).toBeGreaterThan(20);
      expect(order(stores.map(store => rankedOn(store, by)!), lowest), `${by} ${lowest}`).toBe(true);
      expect(stores.every(store => store.reviewCount! >= USUAL_RATINGS && !store.closure)).toBe(true);
    }
  });

  it('narrows by state, city and kind of shop', () => {
    const all = rankStores(parseRanking({ratings: '5'})), california = rankStores(parseRanking({ratings: '5'}, 'california'));
    expect(california.length).toBeGreaterThan(0);
    expect(california.every(store => store.region === 'CA')).toBe(true);
    const city = rankStores(parseRanking({ratings: '5', city: 'san-diego-ca'}, 'california'));
    expect(city.length).toBeGreaterThan(0);
    expect(city.length).toBeLessThanOrEqual(california.length);
    expect(rankStores(parseRanking({ratings: '5', shop: 'local'})).every(store => store.local)).toBe(true);
    expect(rankStores(parseRanking({ratings: '5', shop: 'local'})).length + rankStores(parseRanking({ratings: '5', shop: 'goodwill'})).length).toBeLessThanOrEqual(all.length);
  });

  it('leaves antique stores out of a list of thrift stores unless they are asked for', () => {
    const kinds = (type?: string) => new Set(rankStores(parseRanking({ratings: '5', type})).map(store => store.category));
    expect([...kinds()]).toEqual(['Thrift store']);
    expect([...kinds('antiques')]).toEqual(['Antique store']);
    expect(kinds('all').size).toBe(2);
  });

  it.each(locales)('has every text in %s', locale => {
    const read = (name: string) => JSON.parse(readFileSync(`messages/rankings/${name}.json`, 'utf8')), messages = read(locale);
    expect(Object.keys(messages)).toEqual(Object.keys(read('en')));
    const t = createTranslator({locale, messages, onError: error => { throw error; }});
    for (const key of Object.keys(messages)) for (const count of [0, 1, 2, 5, 100]) expect(t(key as never, {place: 'Texas', names: 'A, B', part: 'Staff', n: '5', count} as never)).toBeTruthy();
  });
});
