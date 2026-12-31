import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ScoredStore, LatLng, NearestHint } from "@/lib/types";
import { haversineMiles } from "@/lib/distance";
import { computeVisitScore } from "@/lib/visit-score";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { matchesBrands } from "@/lib/brands";
import { confirmedPlaceIds, parseGooglePlaceRegistry } from "@/lib/google-place-registry";
import { currentCorroborations, parseCorroborationRegistry, type StoreCorroboration } from "@/lib/osm-corroboration";
import { parseStoreClosures } from "@/lib/store-closures";
import { tidyPlace, tidyStoreName } from "@/lib/store-name";
import { parseStoreHoursText } from "@/lib/hours-source";

// The bundled, pre-scored national store dataset (built by the weekly job from
// classified source snapshots). Read once and memoized. This is the primary data source:
// no Overpass/Census/geocoding at request time, so search and city pages are
// instant and can't be rate-limited.
interface Dataset {
  generatedAt?: string;
  sourceUpdatedAt?: string;
  stores: ScoredStore[];
}
let datasetCache: Dataset | null = null;
function dataset(): Dataset {
  if (datasetCache) return datasetCache;
  try {
    const raw = readFileSync(join(process.cwd(), "data", "stores-us.json"), "utf8");
    const parsed = JSON.parse(raw) as Partial<Dataset>;
    let access: {records?: {storeId: string; location: LatLng; score: number | null}[]} = {};
    try { access = JSON.parse(readFileSync(join(process.cwd(), "data", "store-access.json"), "utf8")); } catch { /* Missing evidence remains absent. */ }
    const walkability = new Map((access.records ?? []).map(record => [record.storeId, record]));
    const stores = (parsed.stores ?? []).map(store => {
      const record = walkability.get(store.id);
      const validLocation = record?.location.lat === store.location.lat && record?.location.lon === store.location.lon;
      const visit = computeVisitScore({neighborhood: hasNeighborhoodBaseline(store.score) ? store.score.total : null, googleRatings: null, walkability: validLocation ? record!.score : null});
      return {...store, score: {...store.score, baselineTotal: store.score.total, total: visit.total ?? store.score.total, visit}};
    });
    datasetCache = { generatedAt: parsed.generatedAt, sourceUpdatedAt: parsed.sourceUpdatedAt, stores };
  } catch {
    datasetCache = { stores: [] };
  }
  return datasetCache;
}
/** The operator's own hours first, then the matched OpenStreetMap shop's. */
function withHours(store: ScoredStore, corroboration: StoreCorroboration | undefined): ScoredStore {
  const operator = store.openingHours ?? parseStoreHoursText(store.sourceTags?.storeHoursDescription);
  if (operator) return {...store, openingHours: operator, hoursSource: 'operator'};
  // The operator says something we cannot read, such as "temporarily closed".
  if (store.sourceTags?.storeHoursDescription || !corroboration?.openingHours) return store;
  return {...store, openingHours: corroboration.openingHours, hoursSource: 'openstreetmap'};
}
let publishedCache: {open: ScoredStore[]; closed: ScoredStore[]} | null = null;
/** Every public list and search reads the open stores. Closed ones are reachable only at their own page. */
function nationalDataset(): ScoredStore[] { return published().open; }
function published(): {open: ScoredStore[]; closed: ScoredStore[]} {
  if (publishedCache) return publishedCache;
  let registry = parseGooglePlaceRegistry(null);
  try { registry = parseGooglePlaceRegistry(JSON.parse(readFileSync(join(process.cwd(), 'data', 'google-place-ids.json'), 'utf8'))); } catch { /* No confirmed identities means no public stores. */ }
  const ids = confirmedPlaceIds(dataset().stores, registry);
  // Free second gate: an unchanged listing that an OpenStreetMap shop of the same
  // brand corroborates (lib/osm-corroboration.ts). Missing file means Google only.
  let corroborations = parseCorroborationRegistry(null);
  try { corroborations = parseCorroborationRegistry(JSON.parse(readFileSync(join(process.cwd(), 'data', 'store-corroborations.json'), 'utf8'))); } catch { /* Google-confirmed listings only. */ }
  const corroborated = currentCorroborations(dataset().stores, corroborations);
  const all = dataset().stores.flatMap((candidate): ScoredStore[] => {
    // Identity checks above read the operator's spelling. People see the tidy one.
    const store = {...withHours(candidate, corroborated.get(candidate.id)), name: tidyStoreName(candidate.name), ...(candidate.locality ? {locality: tidyPlace(candidate.locality)} : {})};
    const googlePlaceId = ids.get(store.id);
    if (googlePlaceId) return [{...store, googlePlaceId, identityBasis: 'google' as const}];
    return corroborated.has(store.id) ? [{...store, identityBasis: 'openstreetmap' as const}] : [];
  });
  let closures = parseStoreClosures(null);
  try { closures = parseStoreClosures(JSON.parse(readFileSync(join(process.cwd(), 'data', 'store-closures.json'), 'utf8'))); } catch { /* No known closures. */ }
  publishedCache = {
    open: all.filter(store => !closures.has(store.id)),
    closed: all.flatMap(store => closures.has(store.id) ? [{...store, closure: closures.get(store.id)}] : []),
  };
  return publishedCache;
}

/** Matching jobs only. Never use this unconfirmed catalog in a public route or page. */
export function allCandidateStores(): readonly ScoredStore[] { return dataset().stores; }

/** Stores known to be closed. For their own pages only, never a list. */
export function closedStores(): readonly ScoredStore[] { return published().closed; }

export function allBundledStores(): readonly ScoredStore[] { return nationalDataset(); }

/** When the bundled dataset was last refreshed (ISO string), for "updated" UI. */
export function datasetGeneratedAt(brandIds: readonly string[] = []): string | null {
  // Independent records currently carry review dates, not publisher update dates.
  if (brandIds.includes('independent') || (!brandIds.length && nationalDataset().some(store => store.operatorType === 'independent' && !store.provenance?.sourceUpdatedAt))) return null;
  if (brandIds.length) {
    const dates = nationalDataset().filter(s => matchesBrands(s, brandIds))
      .map(s => s.provenance?.sourceUpdatedAt).filter((date): date is string => !!date && Number.isFinite(Date.parse(date)));
    if (dates.length) return dates.sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  }
  return dataset().sourceUpdatedAt ?? dataset().generatedAt ?? null;
}

/** Reload the published operator snapshot without inventing a newer source date. */
export async function locateStoresFresh(
  center: LatLng,
  radiusMiles: number,
  brandIds: readonly string[] = [],
): Promise<{ stores: ScoredStore[]; generatedAt: string | null }> {
  // Reload the published, classified operator data. A Goodwill-only OSM lookup
  // must never replace a mixed-brand city list or claim a newer source date.
  return {stores: await locateStores(center, radiusMiles, brandIds), generatedAt: datasetGeneratedAt(brandIds)};
}

/** Deterministic local data only: safe for indexability checks and sitemaps. */
export function locateBundledStores(center: LatLng, radiusMiles: number, brandIds: readonly string[] = []): ScoredStore[] {
  // A degree of latitude is 69 miles. Most stores are ruled out by that alone, before any is copied.
  const degrees = radiusMiles / 68;
  return nationalDataset()
    .flatMap(s => {
      if (Math.abs(s.location.lat - center.lat) > degrees || !matchesBrands(s, brandIds)) return [];
      const distanceMiles = haversineMiles(center, s.location);
      return distanceMiles <= radiusMiles ? [{...s, distanceMiles}] : [];
    })
    .sort((a,b) => b.score.total-a.score.total);
}

/** Only durable, fingerprint-matched identities may enter any public search. */
export async function locateStores(
  center: LatLng,
  radiusMiles: number,
  brandIds: readonly string[] = [],
): Promise<ScoredStore[]> {
  return locateBundledStores(center, radiusMiles, brandIds);
}

/**
 * The single nearest store in the bundled national dataset, regardless of
 * radius. Used to give a useful answer when a search center has no stores in
 * range (rural counties, remote areas): "nearest is 89 mi away in Redding, CA."
 */
export function nearestStore(center: LatLng, brandIds: readonly string[] = []): NearestHint | null {
  let best: ScoredStore | null = null;
  let bestMiles = Infinity;
  for (const s of nationalDataset()) {
    if (!matchesBrands(s, brandIds)) continue;
    const d = haversineMiles(center, s.location);
    if (d < bestMiles) {
      bestMiles = d;
      best = s;
    }
  }
  if (!best) return null;
  return {
    name: best.name,
    locality: best.locality,
    region: best.region,
    distanceMiles: bestMiles,
    location: best.location,
  };
}

/** Restrict enrichment to the finite set of published store coordinates. */
export function isKnownStorePoint(lat: number, lon: number): boolean {
  return nationalDataset().some(s => s.location.lat === lat && s.location.lon === lon);
}
