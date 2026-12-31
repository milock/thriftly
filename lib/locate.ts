import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ScoredStore, LatLng, NearestHint } from "@/lib/types";
import { haversineMiles } from "@/lib/distance";
import { matchesBrands } from "@/lib/brands";
import { sampleSite } from "@/lib/sample-stores";
import { detailFile, type SiteStores, type StoreDetail, type StoreDetails } from "@/lib/site-stores";

const SITE = join(process.cwd(), "data", "site");
/** Tests always get the committed stores. Elsewhere they stand in only while there is no database. */
const COMMITTED_ONLY = !!process.env.VITEST || process.env.THRIFTLY_SAMPLE === "1";

type Site = SiteStores & { details?: StoreDetails };
let siteCache: Site | null = null;
/** The database that scripts/build-site-stores.ts wrote, read once and kept. No request looks anything up elsewhere. */
function site(): Site {
  if (siteCache) return siteCache;
  let read: Site | null = null;
  if (!COMMITTED_ONLY) try { read = JSON.parse(readFileSync(join(SITE, "stores.json"), "utf8")) as SiteStores; } catch { /* Not built. */ }
  if (!read) {
    if (process.env.VERCEL) throw new Error("data/site/stores.json is missing. Run scripts/build-site-stores.ts.");
    read = sampleSite({ ratings: process.env.THRIFTLY_SAMPLE === "1" });
  }
  // From south to north, so that a search looks only at its own stretch of the country.
  read.open.sort((a, b) => a.location.lat - b.location.lat);
  return siteCache = read;
}
const nationalDataset = () => site().open;

/** Stores known to be closed. For their own pages only, never a list. */
export function closedStores(): readonly ScoredStore[] { return site().closed; }
/** Stores the last check did not find. For their own pages only. */
export function unlistedStores(): readonly ScoredStore[] { return site().unlisted; }
/** Where an address leads whose store turned out to be another one. */
export function movedPage(slug: string): string | undefined { return site().moved[slug]; }

const files = new Map<string, StoreDetails>();
/** What only the store's own page shows: review topics, stars, features and the written summary. */
export function storeDetail(id: string): StoreDetail {
  const { details } = site(), name = detailFile(id);
  if (details) return details[id] ?? {};
  if (!files.has(name)) files.set(name, JSON.parse(readFileSync(join(SITE, "details", `${name}.json`), "utf8")) as StoreDetails);
  return files.get(name)![id] ?? {};
}

export function allBundledStores(): readonly ScoredStore[] { return nationalDataset(); }

/** Date of the newest listing (ISO string), for "updated" lines. */
export function datasetGeneratedAt(): string | null { return site().updatedAt; }

/** Where the stores at or above a latitude begin. */
function from(stores: readonly ScoredStore[], lat: number): number {
  let low = 0, high = stores.length;
  while (low < high) { const middle = low + high >> 1; if (stores[middle].location.lat < lat) low = middle + 1; else high = middle; }
  return low;
}

/** Best score first. Reads only our own data, so it is safe while a page is built. */
export function locateBundledStores(center: LatLng, radiusMiles: number, brandIds: readonly string[] = []): ScoredStore[] {
  // A degree of latitude is 69 miles.
  const degrees = radiusMiles / 68, stores = nationalDataset(), found: ScoredStore[] = [];
  for (let i = from(stores, center.lat - degrees); i < stores.length && stores[i].location.lat <= center.lat + degrees; i++) {
    if (!matchesBrands(stores[i], brandIds)) continue;
    const distanceMiles = haversineMiles(center, stores[i].location);
    if (distanceMiles <= radiusMiles) found.push({ ...stores[i], distanceMiles });
  }
  return found.sort((a, b) => b.score.sort - a.score.sort || a.distanceMiles - b.distanceMiles);
}

/** The most stores one search sends to the browser. */
export const SEARCH_LIMIT = 500;
/** The closest stores to a search, best score first, and how many there are in all. */
export function searchStores(center: LatLng, radiusMiles: number, brandIds: readonly string[] = []): { stores: ScoredStore[]; total: number } {
  const all = locateBundledStores(center, radiusMiles, brandIds);
  if (all.length <= SEARCH_LIMIT) return { stores: all, total: all.length };
  const farthest = all.map(store => store.distanceMiles).sort((a, b) => a - b)[SEARCH_LIMIT - 1];
  return { stores: all.filter(store => store.distanceMiles <= farthest).slice(0, SEARCH_LIMIT), total: all.length };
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
