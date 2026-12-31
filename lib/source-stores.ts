import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { LatLng, SourceStore } from "@/lib/types";
import { confirmedPlaceIds, parseGooglePlaceRegistry } from "@/lib/google-place-registry";
import { currentCorroborations, parseCorroborationRegistry, type StoreCorroboration } from "@/lib/osm-corroboration";
import { parseStoreClosures } from "@/lib/store-closures";
import { tidyPlace, tidyStoreName } from "@/lib/store-name";
import { parseStoreHoursText } from "@/lib/hours-source";

// The stores committed to this repository, from operators and OpenStreetMap. The live site shows
// the larger private database (lib/site-stores.ts); these give its long-known stores their ids
// and addresses, and stand in for it where the database cannot be read, such as tests.
interface Dataset {
  generatedAt?: string;
  sourceUpdatedAt?: string;
  stores: SourceStore[];
}
let datasetCache: Dataset | null = null;
function dataset(): Dataset {
  if (datasetCache) return datasetCache;
  try {
    const raw = readFileSync(join(process.cwd(), "data", "stores-us.json"), "utf8");
    const parsed = JSON.parse(raw) as Partial<Dataset>;
    datasetCache = { generatedAt: parsed.generatedAt, sourceUpdatedAt: parsed.sourceUpdatedAt, stores: parsed.stores ?? [] };
  } catch {
    datasetCache = { stores: [] };
  }
  return datasetCache;
}
/** The operator's own hours first, then the matched OpenStreetMap shop's. */
function withHours(store: SourceStore, corroboration: StoreCorroboration | undefined): SourceStore {
  const operator = store.openingHours ?? parseStoreHoursText(store.sourceTags?.storeHoursDescription);
  if (operator) return {...store, openingHours: operator, hoursSource: 'operator'};
  // The operator says something we cannot read, such as "temporarily closed".
  if (store.sourceTags?.storeHoursDescription || !corroboration?.openingHours) return store;
  return {...store, openingHours: corroboration.openingHours, hoursSource: 'openstreetmap'};
}
let publishedCache: {open: SourceStore[]; closed: SourceStore[]} | null = null;
/** Stores that a confirmed Google identity or an OpenStreetMap shop vouches for. */
export function sourceStores(): {open: SourceStore[]; closed: SourceStore[]} {
  if (publishedCache) return publishedCache;
  let registry = parseGooglePlaceRegistry(null);
  try { registry = parseGooglePlaceRegistry(JSON.parse(readFileSync(join(process.cwd(), 'data', 'google-place-ids.json'), 'utf8'))); } catch { /* No confirmed identities means no public stores. */ }
  const ids = confirmedPlaceIds(dataset().stores, registry);
  // Free second gate: an unchanged listing that an OpenStreetMap shop of the same
  // brand corroborates (lib/osm-corroboration.ts). Missing file means Google only.
  let corroborations = parseCorroborationRegistry(null);
  try { corroborations = parseCorroborationRegistry(JSON.parse(readFileSync(join(process.cwd(), 'data', 'store-corroborations.json'), 'utf8'))); } catch { /* Google-confirmed listings only. */ }
  const corroborated = currentCorroborations(dataset().stores, corroborations);
  const all = dataset().stores.flatMap((candidate): SourceStore[] => {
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
export function allCandidateStores(): readonly SourceStore[] { return dataset().stores; }
