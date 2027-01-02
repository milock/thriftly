import type { ScoredStore } from "@/lib/types";
import { DEPARTMENTS, documentedDepartments, type Department } from "@/lib/store-evidence";
import {storeOpenNow} from "@/lib/store-status";
import { matchesBrands, type StoreFilterId } from "@/lib/brands";
import { localFirst } from "@/lib/local-shops";
import {byScore} from "@/lib/score-view";
import { storeKind, type StoreKind } from "@/lib/store-kind";

export type SortKey = "score" | "distance" | "best-nearby";

export interface Filters {
  radiusMiles: number;
  minScore: number;
  openNowOnly: boolean;
  sort: SortKey;
  brandIds: StoreFilterId[];
  departments: Department[];
  /** Only this kind of shop, or null for all of them. */
  kind: StoreKind | null;
}

/** Non-linear radius stops: fine control close in, coarse far out (0.5 → 100 mi). */
export const RADIUS_STOPS = [0.5, 1, 2, 3, 5, 10, 15, 25, 50, 75, 100];

export const DEFAULT_FILTERS: Filters = {
  radiusMiles: 15,
  minScore: 0,
  openNowOnly: false,
  sort: "score",
  brandIds: [],
  departments: [],
  kind: null,
};

export const SORT_LABELS: Record<SortKey, string> = {
  score: "Thrift score",
  distance: "Distance",
  "best-nearby": "Score and distance",
};

// "Best nearby": score with a mild distance penalty (2 pts per mile).
function bestNearby(s: ScoredStore): number {
  return s.score.sort - s.distanceMiles * 2;
}

/**
 * The stores to show, in order. By distance, a local shop counts as a little closer
 * (lib/local-shops.ts); its real distance is what the list shows.
 */
export function applyFilters(stores: ScoredStore[], f: Filters, { now, isLocal = s => !!s.local }: { now?: Date; isLocal?: (store: ScoredStore) => boolean } = {}): ScoredStore[] {
  const filtered = stores.filter((s) => {
    if (!matchesBrands(s, f.brandIds)) return false;
    if (f.kind && storeKind(s) !== f.kind) return false;
    if (f.departments?.length && !documentedDepartments(s).some(department => f.departments.includes(department))) return false;
    if (s.distanceMiles > f.radiusMiles) return false;
    if (f.minScore > 0 && (s.score.total ?? -1) < f.minScore) return false;
    // A live-only filter must exclude unknown store-local hours.
    if (f.openNowOnly && storeOpenNow(s, now) !== true) return false;
    return true;
  });
  const sorted = [...filtered];
  if (f.sort === "score") sorted.sort(byScore);
  else if (f.sort === "distance") return localFirst(sorted, s => s.distanceMiles, isLocal);
  else sorted.sort((a, b) => bestNearby(b) - bestNearby(a));
  return sorted;
}

export function parseDepartments(value: string | null): Department[] {
  const values = new Set((value ?? "").split(","));
  return DEPARTMENTS.filter(value => values.has(value));
}
