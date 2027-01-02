import {describe, expect, it} from 'vitest';
import {CITY_ANTIQUES, CITY_ROWS, cityListed} from '@/components/city/rows';
import {isThrift, parseKind, storeKind} from '@/lib/store-kind';
import type {ScoredStore} from '@/lib/types';
import {testScore} from './helpers';

const stores = (count: number, category: string, score: number): ScoredStore[] => Array.from({length: count}, (_, i) => ({id: `${category} ${i}`, name: category, category, location: {lat: 0, lon: 0}, distanceMiles: i, score: testScore(score)}));

describe('thrift or antique', () => {
  it('goes by the main heading', () => {
    for (const category of [undefined, 'Thrift store', 'Consignment shop', 'Furniture store']) expect(storeKind({category})).toBe('thrift');
    for (const category of ['Antique store', 'Antique furniture store']) expect(storeKind({category})).toBe('antique');
    expect(parseKind('antique')).toBe('antique');
    expect(parseKind('other')).toBeNull();
  });
  it('keeps room for thrift stores on a long city page, and fills a short one', () => {
    const long = cityListed([...stores(80, 'Thrift store', 50), ...stores(40, 'Antique store', 90)]);
    expect(long).toHaveLength(CITY_ROWS);
    expect(long.filter(store => !isThrift(store))).toHaveLength(CITY_ANTIQUES);
    const low = cityListed([...stores(80, 'Thrift store', 90), ...stores(40, 'Antique store', 50)]);
    expect(low.filter(store => !isThrift(store))).toHaveLength(CITY_ANTIQUES);
    expect(cityListed([...stores(20, 'Thrift store', 50), ...stores(50, 'Antique store', 90)])).toHaveLength(CITY_ROWS);
    expect(cityListed([...stores(5, 'Thrift store', 50), ...stores(9, 'Antique store', 90)])).toHaveLength(14);
  });
});
