import {storeBrandId} from '@/lib/brands';
import {formatSourceDate, safeWebsiteUrl} from '@/lib/format';
import {parseHours} from '@/lib/hours';
import {evidenceForStore} from '@/lib/store-evidence';
import {isThrift, storeKind, type StoreKind} from '@/lib/store-kind';
import {storeHref, storeLabel} from '@/lib/store-link';
import {storeWhere} from '@/lib/store-name';
import {storePhoto} from '@/lib/store-photo';
import type {LatLng, ScoredStore, StoreScore} from '@/lib/types';
import evidenceTranslations from '@/data/store-evidence-translations.json';
import {byScore} from '@/lib/score-view';

// Runs on the server only. The list in the browser gets just what a row shows, so the
// evidence files, the brand rules and the full records stay out of the page.

export type RowFact = {id: string; field: string; department: boolean; text?: string; caveat?: string; source: string; url: string; checked: string};

export type CityRow = {
  id: string;
  /** Its place by score. It stays with the store when the list is filtered or sorted. */
  number: number;
  name: string;
  /** The chain has several stores here, so the street tells them apart and leads. */
  streetLeads: boolean;
  street?: string;
  place?: string;
  region?: string;
  /** "Park Slope, Brooklyn, NY", for the photo's description. */
  where: string;
  zip?: string;
  outlet: boolean;
  kind: StoreKind;
  local: boolean;
  /** Local shops only, so they stand out. Rows without leave no gap. */
  photo?: string;
  rating?: number;
  ratings?: number;
  page: string | null;
  at: LatLng;
  placeId?: string;
  miles: number;
  hours?: string;
  zone?: string;
  phone?: string;
  website: string | null;
  score: StoreScore;
  facts: RowFact[];
};

export const isLocalShop = (store: ScoredStore): boolean => !!store.local;

/** The order of a city page: best Thrift score first, then the closest. The page's structured data uses it too. */
export function cityOrder(stores: readonly ScoredStore[]): ScoredStore[] {
  return [...stores].sort(byScore);
}

/** A city page lists this many. Its search link has the rest. */
export const CITY_ROWS = 60;
/** So many of them are antique stores where there are that many. They often score high and would crowd out thrift stores, or score low and leave their button with nothing to show. */
export const CITY_ANTIQUES = 12;
/** The stores a city page lists, in order. */
export function cityListed(stores: readonly ScoredStore[]): ScoredStore[] {
  const ordered = cityOrder(stores);
  if (ordered.length <= CITY_ROWS) return ordered;
  const antiques = ordered.filter(store => !isThrift(store)), thrift = ordered.filter(isThrift);
  const some = antiques.slice(0, Math.max(CITY_ANTIQUES, CITY_ROWS - thrift.length));
  return cityOrder([...thrift.slice(0, CITY_ROWS - some.length), ...some]);
}

const translations: Record<string, Record<string, {value?: string; caveat?: string}>> = evidenceTranslations;

export function cityRows(stores: readonly ScoredStore[], locale: string): CityRow[] {
  const ordered = cityListed(stores);
  const names = ordered.map(storeLabel);
  const chains = new Map<string, number>();
  for (const store of ordered) { const brand = storeBrandId(store); if (brand) chains.set(brand, (chains.get(brand) ?? 0) + 1); }
  return ordered.map((store, i): CityRow => {
    const brand = storeBrandId(store), date = (value?: string) => formatSourceDate(value, locale, store.timezone);
    return {
      id: store.id, number: i + 1, name: names[i],
      streetLeads: !!store.street && !!brand && chains.get(brand)! > 1,
      street: store.street, place: store.locality, region: store.region, where: storeWhere(store), zip: store.zip,
      // Most outlets say so in their name.
      outlet: store.facilityType === 'outlet' && !/outlet/i.test(names[i]),
      kind: storeKind(store),
      local: isLocalShop(store), photo: isLocalShop(store) ? storePhoto(store, 'small') ?? undefined : undefined, rating: store.rating, ratings: store.reviewCount,
      page: storeHref(store, locale), at: store.location, placeId: store.googlePlaceId, miles: store.distanceMiles,
      hours: parseHours(store.openingHours) ? store.openingHours : undefined, zone: store.timezone,
      phone: store.phone, website: safeWebsiteUrl(store.website),
      score: store.score,
      facts: evidenceForStore(store).map((fact): RowFact => {
        const translated = translations[locale]?.[fact.id];
        const size = typeof fact.value === 'number' ? `${fact.comparison === 'greater_than' ? '> ' : fact.comparison === 'approximately' ? '≈ ' : ''}${new Intl.NumberFormat(locale, {numberingSystem: locale === 'ar' ? 'arab' : 'latn'}).format(fact.value)}${fact.unit === 'sq_ft' ? ' ft²' : ''}` : undefined;
        const department = fact.category === 'department';
        return {
          id: fact.id, field: fact.field, department, text: department ? undefined : size ?? translated?.value ?? String(fact.value),
          // The note under the departments already says stock is not promised.
          caveat: department ? undefined : translated?.caveat ?? fact.caveat,
          source: fact.source.name, url: fact.source.url, checked: date(fact.observedAt) ?? '',
        };
      }),
    };
  });
}
