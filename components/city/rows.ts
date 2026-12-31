import {storeBrandId} from '@/lib/brands';
import {nearestFirst} from '@/lib/distance';
import {formatSourceDate, safeWebsiteUrl} from '@/lib/format';
import {parseHours} from '@/lib/hours';
import {hasOnlineVerification} from '@/lib/independent-stores';
import {localFirst, localShopTest} from '@/lib/local-shops';
import {allBundledStores} from '@/lib/locate';
import {hasNeighborhoodBaseline} from '@/lib/scoring';
import {evidenceForStore} from '@/lib/store-evidence';
import {storeHref, storeLabel} from '@/lib/store-link';
import type {FactorKey, LatLng, ScoredStore} from '@/lib/types';
import evidenceTranslations from '@/data/store-evidence-translations.json';

// Runs on the server only. The list in the browser gets just what a row shows, so the
// evidence files, the brand rules and the full records stay out of the page.

export type RowFact = {id: string; field: string; department: boolean; text?: string; caveat?: string; source: string; url: string; checked: string};

export type CityRow = {
  id: string;
  /** Matches the marker on the map. It stays with the store when the list is filtered or sorted. */
  number: number;
  name: string;
  /** The chain has several stores here, so the street tells them apart and leads. */
  streetLeads: boolean;
  street?: string;
  place?: string;
  region?: string;
  zip?: string;
  outlet: boolean;
  local: boolean;
  /** Only when the listing has them. Rows without leave no gap. */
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
  score: {total: number; walkability: number | null; factors: Record<FactorKey, number | null>} | null;
  facts: RowFact[];
  source: {name?: string; url: string | null; official: boolean; fetched: string | null; updated: string | null; hours?: 'operator' | 'openstreetmap'; verified: string | null};
};

const SOURCE_NAMES: Record<string, string> = {
  'alltheplaces-goodwill': 'All the Places · Goodwill locator',
  'alltheplaces-savers': 'All the Places · Savers locator',
  'alltheplaces-buffalo-exchange': 'All the Places · Buffalo Exchange locator',
  'official-salvation-army-locator': 'Salvation Army locator',
  'official-out-of-the-closet-locator': 'Out of the Closet locator',
};

let test: ReturnType<typeof localShopTest> | undefined;
export function isLocalShop(store: ScoredStore): boolean {
  test ??= localShopTest(allBundledStores());
  return !storeBrandId(store) && test(store);
}

/** The order of a city page: closest first, with the head start local shops get. The page's structured data uses it too. */
export function cityOrder(stores: readonly ScoredStore[]): ScoredStore[] {
  return localFirst(nearestFirst(stores), store => store.distanceMiles, isLocalShop);
}

const FACTORS: FactorKey[] = ['medianHomeValue', 'medianHouseholdIncome', 'pctBachelorsPlus', 'medianGrossRent'];
const translations: Record<string, Record<string, {value?: string; caveat?: string}>> = evidenceTranslations;

export function cityRows(stores: readonly ScoredStore[], locale: string): CityRow[] {
  const ordered = cityOrder(stores);
  const names = ordered.map(storeLabel);
  const chains = new Map<string, number>();
  for (const store of ordered) { const brand = storeBrandId(store); if (brand) chains.set(brand, (chains.get(brand) ?? 0) + 1); }
  return ordered.map((store, i): CityRow => {
    const brand = storeBrandId(store), date = (value?: string) => formatSourceDate(value, locale, store.timezone);
    const scored = hasNeighborhoodBaseline(store.score);
    return {
      id: store.id, number: i + 1, name: names[i],
      streetLeads: !!store.street && !!brand && chains.get(brand)! > 1,
      street: store.street, place: store.locality, region: store.region, zip: store.sourceTags?.['addr:postcode'],
      // Most outlets say so in their name.
      outlet: store.facilityType === 'outlet' && !/outlet/i.test(names[i]),
      local: isLocalShop(store),
      page: storeHref(store, locale), at: store.location, placeId: store.googlePlaceId, miles: store.distanceMiles,
      hours: parseHours(store.openingHours) ? store.openingHours : undefined, zone: store.timezone,
      phone: store.phone, website: safeWebsiteUrl(store.website),
      score: scored ? {
        total: Math.round(store.score.total), walkability: store.score.visit?.components.walkability.normalized ?? null,
        factors: Object.fromEntries(FACTORS.map(key => [key, store.score.factors[key].value])) as Record<FactorKey, number | null>,
      } : null,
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
      source: {
        name: SOURCE_NAMES[store.provenance?.source ?? ''] ?? store.provenance?.source, url: safeWebsiteUrl(store.provenance?.sourceUrl),
        official: store.provenance?.source === 'official-independent-website',
        fetched: date(store.provenance?.fetchedAt), updated: date(store.provenance?.sourceUpdatedAt),
        hours: store.openingHours ? store.hoursSource ?? 'operator' : undefined,
        verified: hasOnlineVerification(store) ? date(store.verification!.checkedAt) : null,
      },
    };
  });
}
