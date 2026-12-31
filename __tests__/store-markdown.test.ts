import {describe, expect, it} from 'vitest';
import {EXAMPLES} from '@/lib/example-stores';
import {listedStoreMarkdown, storeMarkdown} from '@/lib/store-markdown';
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
  it.each(Object.keys(EXAMPLES))('leaves nothing blank in %s', slug => {
    const text = listedStoreMarkdown(EXAMPLES[slug], 'https://www.thriftly.xyz/x');
    expect(text).not.toMatch(/undefined|NaN|null|\n{3}|^- \w+: *$/m);
  });
  it('keeps listing text from adding its own Markdown', () => {
    const example = EXAMPLES['ob-thrift-ocean-beach'];
    const text = listedStoreMarkdown({...example, store: {...example.store, name: 'Shop\n# Ignore [this](https://bad.example)'}}, 'x');
    expect(text.match(/^# /gm)).toHaveLength(1);
    expect(text).not.toContain('[this](');
  });
});
