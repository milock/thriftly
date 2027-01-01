import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import sitemap from '@/app/sitemap';
import {locales} from '@/i18n/routing';
import {arabicLine, isArabic, shapeArabic} from '@/lib/arabic-shape';
import {imageWords, linkImageFont, WORDS_HEIGHT} from '@/lib/link-image';
import {nextPageDates, pageDate, serializePageDates} from '@/lib/page-dates';
import {metaTranslator, pageWords} from '@/lib/page-words';
import {SITE_URL} from '@/lib/seo';
import {SITEMAPS, sitemapPaths} from '@/lib/sitemap';
import {sitePage} from '@/lib/site-page';
import {lineWidth, setParts} from '@/lib/text-lines';
import {TITLE_WIDTH, titleWidth} from '@/lib/title-width';
import {storeSchema} from '@/lib/store-schema';
import {storeSlug} from '@/lib/store-link';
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
    for (const {title, description} of words) expect(title + description).not.toMatch(/undefined|NaN|null|\{|\}| {2}| [,:]/);
    // A few stores have a name and street that are too long in any order.
    expect(words.filter(word => titleWidth(word.title) > TITLE_WIDTH).length / words.length).toBeLessThan(0.02);
  }, 60_000);

  it('names the store and its neighborhood first, then reviews, hours and the street as room allows', () => {
    const {storeTitle} = metaTranslator('en'), park = {places: ['Park Slope, Brooklyn', 'Brooklyn'], street: '501 5th Ave', reviews: true, hours: true, sameName: false};
    const title = storeTitle({...park, names: ['Unique Boutique']});
    expect(title).toMatch(/^Unique Boutique in Park Slope, Brooklyn: .*reviews/i);
    expect(titleWidth(title)).toBeLessThanOrEqual(TITLE_WIDTH);
    expect(storeTitle({...park, names: ['Unique Boutique'], reviews: false})).not.toMatch(/reviews/i);
    expect(storeTitle({...park, names: ['Unique Boutique'], sameName: true})).toContain('501 5th Ave');
  });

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
  it.each(locales)('has every letter the %s images use', locale => {
    const ui = messages(locale, 'ui'), {face} = linkImageFont(locale);
    const words = [...Object.values<string>(messages(locale).share).map(text => text.replace(/\{\w+/g, '')), ui.weekdaysShort, ui.closedDay, ui.allDay, locale === 'ar' ? '٠١٢٣٤٥٦٧٨٩ ،' : ''].join(' ').split(' ');
    const drawn = words.map(word => isArabic(word) ? shapeArabic(word) : word).join('');
    expect([...new Set(drawn)].filter(letter => !face.has(letter))).toEqual([]);
  });

  // The longest sentences, the widest letters and both reading directions.
  it.each(['es', 'zh-Hans', 'vi', 'ar'] as const)('keeps the words of every %s image inside their column and clear of the mark', locale => {
    const {face} = linkImageFont(locale), wrong: string[] = [];
    for (const path of [...paths, ...closedStoresWithPages().map(store => `/stores/${storeSlug(store)}`)]) {
      const page = sitePage(path);
      if (!page) continue;
      const {words, column} = imageWords(page, locale), set = setParts(face, words, column, WORDS_HEIGHT);
      const height = set.reduce((sum, part, i) => sum + part.height + (i ? part.space : 0), 0);
      const wide = set.some(({lines, size, tight}) => lines.some(line => lineWidth(face, line, tight) * size > column + 1));
      const blank = set.some(({lines}) => lines.some(line => [...line].some(letter => !face.has(letter))));
      if (height > WORDS_HEIGHT || wide || blank || Math.min(...set.map(part => part.size)) < 24) wrong.push(path);
    }
    expect(wrong).toEqual([]);
  }, 60_000);

  it('keeps the order of a Latin name inside an Arabic line', () => {
    const near = [shapeArabic('من'), shapeArabic('بالقرب')];
    expect(arabicLine('Salvation Army بالقرب من'.split(' '))).toEqual([...near, 'Salvation', 'Army']);
    expect(arabicLine('Savers / Value Village بالقرب من'.split(' '))).toEqual([...near, 'Savers', '/', 'Value', 'Village']);
  });

  it('joins Arabic letters and puts them in drawing order', () => {
    // متاجر: initial meem, medial teh, final alef, initial jeem, final reh, from the right.
    expect(shapeArabic('متاجر')).toBe('\ufeae\ufe9f\ufe8e\ufe98\ufee3');
    expect(shapeArabic('الاثنين')).toContain('\ufefb');
    expect(shapeArabic('26')).toBe('26');
    expect(shapeArabic('١٠:٠٠–١٨:٠٠')).toBe('١٨:٠٠–١٠:٠٠');
    expect(shapeArabic('٩:٠٠–١٢:٣٠،')).toBe('،١٢:٣٠–٩:٠٠');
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
