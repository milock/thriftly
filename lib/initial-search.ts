import 'server-only';
import {nearestStore, searchStores} from '@/lib/locate';
import {parseInitialSearch, type InitialSearchQuery, type SearchParams} from '@/lib/search-query';
import type {NearestHint, ScoredStore} from '@/lib/types';

export interface InitialSearch {
  initialQuery: InitialSearchQuery | null;
  initialStores: ScoredStore[];
  /** How many stores the search found, which can be more than it lists. */
  initialTotal: number;
  initialNearest: NearestHint | null;
}

/** Bundled listings only. No third-party lookup runs while the HTML renders. */
export function prepareInitialSearch(params: SearchParams): InitialSearch {
  const initialQuery = parseInitialSearch(params);
  if (!initialQuery) return {initialQuery: null, initialStores: [], initialTotal: 0, initialNearest: null};
  const {center, filters} = initialQuery;
  const {stores, total} = searchStores(center, filters.radiusMiles, filters.brandIds);
  return {
    initialQuery,
    initialStores: stores,
    initialTotal: total,
    initialNearest: stores.length ? null : nearestStore(center, filters.brandIds),
  };
}
