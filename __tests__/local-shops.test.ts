import {describe, expect, it} from 'vitest';
import {localFirst, localShopTest} from '@/lib/local-shops';

const shop = (name: string, website?: string, region = 'California') => ({name, website, region});

describe('local shops', () => {
  const all = [shop('OB Thrift', 'https://www.ebay.com/str/ob'), shop('Other Shop', 'https://www.ebay.com/str/other', 'Texas'),
    shop('Family A', 'https://family.com/a'), shop('Family B', 'https://www.family.com/b'),
    shop('Wide A', 'https://wide.com'), shop('Wide B', 'https://wide.com', 'Nevada'),
    ...Array.from({length: 5}, (_, i) => shop(`Many ${i}`, 'https://many.org'))];
  const isLocal = localShopTest(all);
  it('keeps one-off shops and small families', () => {
    expect(isLocal(all[0])).toBe(true); expect(isLocal(all[2])).toBe(true); expect(isLocal(shop('No Site Thrift'))).toBe(true);
  });
  it('leaves out known chains, groups in two states and groups of five or more', () => {
    expect(isLocal(shop('Goodwill Retail Store and Donation Center'))).toBe(false);
    expect(isLocal(shop("Plato’s Closet San Diego".replace('’', "'")))).toBe(false);
    expect(isLocal(all[4])).toBe(false); expect(isLocal(all[6])).toBe(false);
  });
  it('moves a local shop up a little, never far', () => {
    const list = [{id: 'chain', miles: 3, local: false}, {id: 'near', miles: 4, local: true}, {id: 'chain2', miles: 10, local: false}, {id: 'far', miles: 13, local: true}];
    expect(localFirst(list, x => x.miles, x => x.local).map(x => x.id)).toEqual(['near', 'chain', 'chain2', 'far']);
  });
});
