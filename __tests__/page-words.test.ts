import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import sitemap from '@/app/sitemap';
import {locales} from '@/i18n/routing';
import {isArabic, shapeArabic} from '@/lib/arabic-shape';
import {nextPageDates, pageDate, serializePageDates} from '@/lib/page-dates';
import {pageWords} from '@/lib/page-words';
import {SITE_URL} from '@/lib/seo';
import {SITEMAPS, sitemapPaths} from '@/lib/sitemap';
import {TITLE_WIDTH, titleWidth} from '@/lib/title-width';
import {storeSchema} from '@/lib/store-schema';
import {closedStoresWithPages} from '@/lib/store-pages';

const messages = (locale: string, file = 'meta') => JSON.parse(readFileSync(join(process.cwd(), 'messages', file, `${locale}.json`), 'utf8'));
const paths = SITEMAPS.flatMap(name => sitemapPaths(name));

describe('words in search results', () => {
  it('has the same strings in every language', () => {
    const keys = (value: unknown, at = ''): string[] => value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value).flatMap(([key, item]) => keys(item, `${at}.${key}`)) : [at];
    for (const locale of locales) expect(keys(messages(locale)).sort(), locale).toEqual(keys(messages('en')).sort());
  });

  it.each(['en', 'ar'])('gives no two pages the same title or description in %s', locale => {
    const words = paths.flatMap(path => { const text = pageWords(path, locale); return text ? [text] : []; });
    expect(words.length).toBeGreaterThan(paths.length - 10);
    expect(new Set(words.map(word => word.title)).size).toBe(words.length);
    expect(new Set(words.map(word => word.description)).size).toBe(words.length);
    for (const {title, description} of words) expect(title + description).not.toMatch(/undefined|NaN|null|\{|\}| {2}/);
    // A few stores have a name and street that are too long in any order.
    expect(words.filter(word => titleWidth(word.title) > TITLE_WIDTH).length / words.length).toBeLessThan(0.02);
  }, 60_000);

  it('leaves pages that are not about stores to their own words', () => {
    for (const path of ['/privacy', '/terms', '/how-we-score', '/goodwill/nowhere-zz', '/stores/nothing']) expect(pageWords(path, 'en')).toBeNull();
  });
});

describe('sitemap files', () => {
  it('split the full sitemap without losing or repeating a page', () => {
    expect(new Set(paths).size).toBe(paths.length);
    const listed = sitemap();
    expect(new Set(listed.map(entry => entry.url.slice(SITE_URL.length)).filter(path => !/^\/(es|zh-Hans|zh-Hant|tl|vi|ar)(\/|$)/.test(path)))).toEqual(new Set(paths));
    expect(listed.length).toBeLessThan(50_000);
  }, 30_000);
});

describe('page dates', () => {
  const before = {'/a': ['1', '2026-11-06'], '/b': ['2', '2026-11-06'], '/gone': ['3', '2026-11-06']} as const;
  it('move only for pages whose content changed', () => {
    const after = nextPageDates(before, {'/a': '1', '/b': '9', '/new': '4'}, '2027-01-04');
    expect(after).toEqual({'/a': ['1', '2026-11-06'], '/b': ['9', '2027-01-04'], '/new': ['4', '2027-01-04']});
    expect(JSON.parse(serializePageDates(after))).toEqual(after);
  });
  it('are left out when the content no longer matches', () => {
    expect(pageDate('/a', {'/a': '1'}, before)).toBe('2026-11-06');
    expect(pageDate('/a', {'/a': 'changed'}, before)).toBeUndefined();
    expect(pageDate('/unknown', {'/unknown': '1'}, before)).toBeUndefined();
  });
  it('are never earlier than the first day store pages existed', () => {
    expect(pageDate('/stores/x', {'/stores/x': '1'}, {'/stores/x': ['1', '2026-11-06']})).toBe('2026-12-30');
  });
});

describe('share image letters', () => {
  /** The characters a font file maps, read from its cmap table (format 4 or 12). */
  function letters(file: string): Set<number> {
    const data = readFileSync(join(process.cwd(), 'lib/link-image-fonts', file)), found = new Set<number>();
    const tables = Array.from({length: data.readUInt16BE(4)}, (_, i) => 12 + i * 16);
    const cmap = data.readUInt32BE(tables.find(at => data.toString('latin1', at, at + 4) === 'cmap')! + 8);
    for (let i = 0; i < data.readUInt16BE(cmap + 2); i++) {
      const at = cmap + data.readUInt32BE(cmap + 4 + i * 8 + 4), format = data.readUInt16BE(at);
      if (format === 12) for (let g = 0; g < data.readUInt32BE(at + 12); g++) {
        const group = at + 16 + g * 12;
        for (let code = data.readUInt32BE(group); code <= data.readUInt32BE(group + 4); code++) found.add(code);
      }
      if (format === 4) {
        const segments = data.readUInt16BE(at + 6) / 2;
        for (let s = 0; s < segments; s++) {
          const end = data.readUInt16BE(at + 14 + s * 2), start = data.readUInt16BE(at + 16 + (segments + s) * 2);
          for (let code = start; code <= end && code !== 0xffff; code++) found.add(code);
        }
      }
    }
    return found;
  }

  it.each([['ar', 'arabic.ttf'], ['zh-Hans', 'chinese-simplified.ttf'], ['zh-Hant', 'chinese-traditional.ttf']])('has every letter the %s images use', (locale, file) => {
    const ui = messages(locale, 'ui'), have = letters(file);
    const words = [...Object.values<string>(messages(locale).share).map(text => text.replace(/\{\w+/g, '')), ui.weekdaysShort, ui.closedDay, ui.allDay, locale === 'ar' ? '٠١٢٣٤٥٦٧٨٩' : ''].join(' ').split(' ');
    const drawn = words.map(word => isArabic(word) ? shapeArabic(word) : word).join('');
    // Everything below U+0370 and general punctuation comes from Geist.
    const missing = [...new Set(drawn)].filter(letter => letter.codePointAt(0)! >= 0x600 && !/[\u2000-\u206f]/.test(letter) && !have.has(letter.codePointAt(0)!));
    expect(missing).toEqual([]);
  });

  it('joins Arabic letters and puts them in drawing order', () => {
    // متاجر: initial meem, medial teh, final alef, initial jeem, final reh, from the right.
    expect(shapeArabic('متاجر')).toBe('\ufeae\ufe9f\ufe8e\ufe98\ufee3');
    expect(shapeArabic('الاثنين')).toContain('\ufefb');
    expect(shapeArabic('26')).toBe('26');
    expect(shapeArabic('١٠:٠٠–١٨:٠٠')).toBe('١٨:٠٠–١٠:٠٠');
  });
});

describe('store data for search engines', () => {
  it('says nothing about hours at a closed store, and still names its page', () => {
    for (const store of closedStoresWithPages()) {
      const schema = storeSchema(store);
      expect(schema).not.toHaveProperty('openingHoursSpecification');
      expect(schema).toHaveProperty('url');
      if (store.closure === 'permanent') { expect(schema).not.toHaveProperty('telephone'); expect(schema).not.toHaveProperty('sameAs'); }
    }
  });
});
