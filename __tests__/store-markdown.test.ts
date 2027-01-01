import {afterEach, describe, expect, it, vi} from 'vitest';
import {sampleSite} from '@/lib/sample-stores';
import * as locate from '@/lib/locate';
import {storeMarkdown} from '@/lib/store-markdown';
import {closedStoresWithPages, storesNearby, storesWithPages} from '@/lib/store-pages';

describe('Markdown copies of store pages', () => {
  it('gives the facts of a listed store and links to its neighbors’ copies', () => {
    const store = storesWithPages().find(item => item.phone && storesNearby(item).length > 0)!;
    const text = storeMarkdown(store, storesNearby(store));
    expect(text).toMatch(/^# /);
    expect(text).toContain('## Opening hours\n\n- Monday:');
    expect(text).toMatch(/- Phone: \(\d{3}\)/);
    expect(text).toMatch(/\]\(https:\/\/www\.thriftly\.xyz\/stores\/[a-z0-9-]+\.md\)/);
    expect(text).not.toMatch(/undefined|NaN|null/);
  });
  it('says first that a store has closed, and gives no hours', () => {
    const [closed] = closedStoresWithPages();
    if (!closed) return;
    const text = storeMarkdown(closed, []);
    expect(text).toMatch(/\*\*This store is (permanently|temporarily) closed\.\*\*/);
    expect(text).not.toContain('## Opening hours');
  });
  describe('with everything a listing can have', () => {
    const site = sampleSite({ratings: true});
    afterEach(() => vi.restoreAllMocks());
    const write = (store: (typeof site.open)[number]) => { vi.spyOn(locate, 'storeDetail').mockReturnValue(site.details[store.id] ?? {}); return storeMarkdown(store, []); };
    it('leaves nothing blank', () => {
      for (const store of [...site.open.filter((_, i) => i % 40 === 0), ...site.open.slice(-8), ...site.closed]) expect(write(store), store.id).not.toMatch(/undefined|NaN|null|\n{3}|^- \w+: *$/m);
    });
    it('gives the score with the points of each part', () => {
      const text = write(site.open.find(store => store.score.total !== null)!);
      expect(text).toMatch(/## Thrift score\n\n\d+ out of 100/);
      expect(text).toMatch(/- Shopper ratings: \d+ of 30/);
    });
    it('keeps listing text from adding its own Markdown', () => {
      const text = write({...site.open.at(-1)!, brandId: undefined, name: 'Shop\n# Ignore [this](https://bad.example)'});
      expect(text.match(/^# /gm)).toHaveLength(1);
      expect(text).not.toContain('[this](');
    });
  });
});
