import {createTranslator} from 'next-intl';
import ar from '@/messages/meta/ar.json';
import en from '@/messages/meta/en.json';
import es from '@/messages/meta/es.json';
import tl from '@/messages/meta/tl.json';
import vi from '@/messages/meta/vi.json';
import zhHans from '@/messages/meta/zh-Hans.json';
import zhHant from '@/messages/meta/zh-Hant.json';
import uiAr from '@/messages/ui/ar.json';
import uiEn from '@/messages/ui/en.json';
import uiEs from '@/messages/ui/es.json';
import uiTl from '@/messages/ui/tl.json';
import uiVi from '@/messages/ui/vi.json';
import uiZhHans from '@/messages/ui/zh-Hans.json';
import uiZhHant from '@/messages/ui/zh-Hant.json';
import {isLocale, type Locale} from '@/i18n/routing';
import {BRANDS, getBrand, storeBrandId, type StoreBrand} from '@/lib/brands';
import {citiesInState, CITIES} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {mostShowHours} from '@/lib/city-pages';
import {haversineMiles} from '@/lib/distance';
import {formatPhone} from '@/lib/format';
import {parseHours, summarizeWeek} from '@/lib/hours';
import {allBundledStores, locateBundledStores} from '@/lib/locate';
import {sitePage, tally, type SitePage} from '@/lib/site-page';
import {shortStoreLabel, storeLabel} from '@/lib/store-link';
import {tidyPlace} from '@/lib/store-name';
import {fitTitle} from '@/lib/title-width';
import type {ScoredStore} from '@/lib/types';

// Imported here and not in i18n/request.ts, which sends its messages to every visitor.
const MESSAGES = {en, es, 'zh-Hans': zhHans, 'zh-Hant': zhHant, tl, vi, ar} satisfies Record<Locale, unknown>;
const UI = {en: uiEn, es: uiEs, 'zh-Hans': uiZhHans, 'zh-Hant': uiZhHant, tl: uiTl, vi: uiVi, ar: uiAr} satisfies Record<Locale, unknown>;

type Values = Record<string, string | number>;
const translators = new Map<Locale, ReturnType<typeof createWords>>();
/** One per language, because it keeps each sentence once it has parsed it. */
export function metaTranslator(locale: string): ReturnType<typeof createWords> {
  const language: Locale = isLocale(locale) ? locale : 'en';
  const known = translators.get(language) ?? createWords(language);
  translators.set(language, known);
  return known;
}

function createWords(language: Locale) {
  const t = createTranslator({locale: language, messages: MESSAGES[language] as Record<string, unknown>, timeZone: 'UTC'}) as unknown as {(key: string, values?: Values): string; raw: (key: string) => unknown};
  return {
    t,
    ui: UI[language],
    /** The longest wording of a title that is not cut off in results. */
    title: (key: string, values: Values) => fitTitle((t.raw(key) as string[]).map((_, i) => t(`${key}.${i}`, values))),
    /**
     * The same for a store with a shorter name to fall back on. Its hours or phone number matter
     * more in results than its full name, so the wording without them comes last.
     */
    storeTitle: (key: string, names: readonly string[], place: string) => {
      const wordings = names.map(store => (t.raw(key) as string[]).map((_, i) => t(`${key}.${i}`, {store, place})));
      return fitTitle([...wordings.flatMap(all => all.slice(0, -1)), ...wordings.map(all => all[all.length - 1])]);
    },
    list: (items: string[], type: 'conjunction' | 'disjunction' | 'unit' = 'conjunction') => new Intl.ListFormat(language, {type, style: type === 'unit' ? 'narrow' : 'long'}).format(items),
    weekly: (hours: string | undefined) => {
      const week = parseHours(hours), ui = UI[language];
      const text = week && summarizeWeek(week, language, ui.weekdaysShort.split(' '), {closed: ui.closedDay, allDay: ui.allDay});
      return text && text.replaceAll(', ', language === 'ar' ? '، ' : language.startsWith('zh') ? '，' : ', ');
    },
    /** Sentences in order of importance. The last one is left out when results would cut it off. */
    describe: (sentences: (string | false | null | undefined)[], extra = '') => {
      const chinese = language.startsWith('zh'), said = sentences.flatMap(text => text ? [text.replace(/\s+/g, ' ').trim()] : []).join(chinese ? '' : ' ');
      const text = said.length + extra.length < (chinese ? 90 : LONGEST_DESCRIPTION) ? [said, extra].filter(Boolean).join(chinese ? '' : ' ') : said;
      // Chinese keeps a space around Latin names and numbers. The parts are joined without one.
      return chinese ? text.replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2').replace(/([A-Za-z0-9)])([\u4e00-\u9fff])/g, '$1 $2') : text;
    },
  };
}

/** Results show about this many letters of a description. */
const LONGEST_DESCRIPTION = 165;

/** "Suite 3" helps at the door, not in a title. */
export const streetOnly = (street = '') => tidyPlace(street).replace(/,?\s+(?:(?:ste|suite|unit|apt|bldg|building|space|spc)\b\.?|#).*$/i, '');

/** How far "nearby" reaches in a store's description. A longer way is not a second stop. */
const NEARBY_MILES = 5;
/** A week with a different time every day would fill the whole description. */
const LONGEST_WEEK = 64;

export type PageWords = {title: string; description: string};

/**
 * The title and description search results show, written from the stores on the page.
 * Null for pages that say it best themselves: legal pages, guides, closed stores, empty cities.
 */
export function pageWords(path: string, locale: string): PageWords | null {
  const page = sitePage(path);
  return page && wordsFor(page, locale);
}

function wordsFor(page: SitePage, locale: string): PageWords | null {
  const {t, title, list, describe} = metaTranslator(locale);
  if (page.kind === 'store') return storeWords(page.store, locale);

  const count = page.stores.length;
  switch (page.kind) {
    case 'home': case 'search': case 'all': {
      const values = {
        count, brands: list([...BRANDS.slice(0, 3).map(brand => brand.name), t('independent.shops')]),
        cities: page.kind === 'all' ? CITIES.filter(city => reaches(city.slug, city.radiusMiles)).length : 0,
      };
      return {title: title(`${page.kind}.title`, values), description: describe([t(`${page.kind}.description`, values)])};
    }
    case 'brand': {
      const values = {brand: page.brand.name, count}, key = page.brand.id === 'goodwill' ? 'goodwill' : 'brand';
      return {title: title(`${key}.title`, values), description: describe([t(`${key}.description`, values)])};
    }
    case 'state': {
      const cities = citiesInState(page.state.code).filter(city => reaches(city.slug, city.radiusMiles, ['goodwill'])).slice(0, 4).map(city => city.city);
      if (!cities.length) return null;
      const values = {state: page.state.name, count, cities: list(cities, 'disjunction')};
      return {title: title('state.title', values), description: describe([t('state.description', values)])};
    }
    case 'independent': {
      const values = {place: `${page.city.city}, ${page.city.state}`, count, names: list(page.stores.slice(0, 3).map(store => store.name))};
      return {title: title('independent.title', values), description: describe([t('independent.description', values)], t('tail'))};
    }
    case 'city': {
      const key = page.brand ? 'cityBrand' : 'cityAll';
      const areas = tally(page.stores, store => tidyPlace(store.locality)).slice(0, 4).map(([area]) => area);
      const values = {
        place: `${page.city.city}, ${page.city.state}`, count, radius: page.city.radiusMiles,
        brand: page.brand?.name ?? '', brands: brandTally(page.stores, locale), areas: list(areas),
      };
      // One area would repeat the city's own name.
      const description = page.brand && areas.length > 1 ? 'descriptionAreas' : 'description';
      return {title: title(`${key}.${mostShowHours(page.stores) ? 'titleHours' : 'titlePhone'}`, values), description: describe([t(`${key}.${description}`, values)], t('tail'))};
    }
  }
}

function reaches(slug: string, radius: number, brands: string[] = []): boolean {
  const center = cityCentroid(slug);
  return !!center && locateBundledStores(center, radius, brands).length > 0;
}

/** "Goodwill (14), Salvation Army (3) and independent shops (2)" */
function brandTally(stores: readonly ScoredStore[], locale: string): string {
  const {t, list} = metaTranslator(locale);
  return list(tally(stores, store => storeBrandId(store) ?? 'independent').flatMap(([id, count]) => {
    const brand: StoreBrand | undefined = getBrand(id);
    return brand ? [`${brand.name} (${new Intl.NumberFormat(locale).format(count)})`] : id === 'independent' ? [t('independent.names', {count})] : [];
  }));
}

function storeWords(store: ScoredStore, locale: string): PageWords | null {
  // The store page has its own words for a shop that has closed.
  if (store.closure) return null;
  const {t, storeTitle, weekly, describe} = metaTranslator(locale);
  const label = storeLabel(store), week = weekly(store.openingHours);
  const facts = week ? store.phone ? 'titleHoursPhone' : 'titleHours' : store.phone ? 'titlePhone' : 'titlePlain';
  const locality = tidyPlace(store.locality), address = [tidyPlace(store.street), locality, [store.region, store.sourceTags?.['addr:postcode']].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const {lat} = store.location, degrees = NEARBY_MILES / 68;
  const nearby = allBundledStores().filter(other => other.id !== store.id && Math.abs(other.location.lat - lat) < degrees && haversineMiles(store.location, other.location) <= NEARBY_MILES).length;
  return {
    title: storeTitle(`store.${facts}`, [...new Set([label, shortStoreLabel(store)])], [streetOnly(store.street), locality].filter(Boolean).join(', ')),
    description: describe([
      t('store.where', {store: label, address}),
      week && (week.length > LONGEST_WEEK ? t('store.hoursDaily') : t('store.hours', {hours: week})),
      store.phone && t('store.phone', {phone: formatPhone(store.phone)}),
    ], nearby ? t('store.nearby', {count: nearby, radius: NEARBY_MILES}) : ''),
  };
}
