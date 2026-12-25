import {describe, expect, it} from 'vitest';
import {readFileSync} from 'node:fs';
import {IntlMessageFormat} from 'intl-messageformat';
import {getCity} from '@/lib/cities';
import {mostShowHours, nearbyCities} from '@/lib/city-pages';

const locales = ['en', 'es', 'zh-Hans', 'zh-Hant', 'tl', 'vi', 'ar'];

describe('city page titles', () => {
  it('promises hours only when at least half the stores show them', () => {
    const known = {openingHours: 'Mo-Su 09:00-20:00'}, unknown = {};
    expect(mostShowHours([known, unknown])).toBe(true);
    expect(mostShowHours([known, unknown, unknown])).toBe(false);
    expect(mostShowHours([])).toBe(false);
  });
  it.each(locales)('renders every %s title and description', locale => {
    const pages = JSON.parse(readFileSync(`messages/pages/${locale}.json`, 'utf8'));
    const directory = JSON.parse(readFileSync(`messages/directory/${locale}.json`, 'utf8'));
    const values = {place: 'Tampa, FL', brand: 'Savers', radius: 20};
    const messages = [pages.cityMeta, pages.cityMetaHours, pages.cityDescription, pages.cityDescriptionHours, pages.hubMeta,
      ...['cityAllMeta', 'cityAllMetaHours', 'cityBrandMeta', 'cityBrandMetaHours', 'cityAllDescription', 'cityAllDescriptionHours', 'cityBrandDescription', 'cityBrandDescriptionHours', 'brandMeta', 'allMeta'].map(key => directory[key])];
    for (const message of messages) for (const count of [1, 2, 23]) expect(String(new IntlMessageFormat(message, locale).format({...values, count}))).not.toMatch(/[{}]/);
  });
  it('reads naturally in English', () => {
    const pages = JSON.parse(readFileSync('messages/pages/en.json', 'utf8'));
    const text = (key: string, count: number) => new IntlMessageFormat(pages[key], 'en').format({count, place: 'Tampa, FL', radius: 20});
    expect(text('cityMetaHours', 23)).toBe('Goodwill near Tampa, FL: 23 locations, hours & directions');
    expect(text('cityMeta', 1)).toBe('Goodwill near Tampa, FL: 1 location, phone numbers & directions');
    expect(text('cityDescriptionHours', 23)).toBe('Hours, addresses, phone numbers and directions for 23 Goodwill stores within 20 miles of Tampa, FL. Compare them on one map before you go.');
  });
});

it('links each city page to its closest neighbours that have stores', () => {
  const nearby = nearbyCities(getCity('kansas-city-mo')!, ['goodwill']);
  expect(nearby).toHaveLength(8);
  expect(nearby.map(city => city.slug)).not.toContain('kansas-city-mo');
  expect(nearby.map(city => city.state)).toContain('KS');
});
