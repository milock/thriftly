import type { PartKey } from "@/lib/store-score";

export interface LatLng {
  lat: number;
  lon: number;
}

export interface Store {
  id: string; // e.g. "node/123456"
  name: string;
  /** Persisted, conservatively confirmed identity; never matched during rendering. */
  googlePlaceId?: string;
  /** Why a listing is public: a confirmed Google identity, or OSM corroboration. */
  identityBasis?: 'google' | 'openstreetmap';
  brandId?: string;
  brand?: string;
  operator?: string;
  /** Local independent operators may have multiple shops within their region. */
  operatorType?: 'independent' | 'chain';
  /** Deliberate evidence review, separate from a source import or refresh. */
  verification?: {
    method: 'official-website-review';
    checkedAt: string;
    sourceUrls: string[];
  };
  sourcingModel?: 'donation' | 'buy-sell-trade' | 'mixed' | 'unknown';
  merchandiseScope?: 'general' | 'fashion' | 'home-improvement' | 'books' | 'unknown';
  location: LatLng;
  address?: string;
  street?: string; // "7631 Girard Avenue"
  neighborhood?: string; // "North Park" (reverse-geocoded; finer than city)
  locality?: string; // city, "San Diego"
  region?: string; // "CA"
  openingHours?: string;
  /** Who published openingHours, for attribution next to them. */
  hoursSource?: 'operator' | 'openstreetmap';
  /** IANA time zone at the store, independent of the shopper's browser zone. */
  timezone?: string;
  facilityType?: 'retail' | 'outlet' | 'donation' | 'warehouse' | 'office' | 'services' | 'unknown';
  sourceTags?: Record<string, string>;
  sourceAliases?: string[];
  provenance?: {
    source: string;
    sourceId: string;
    sourceUrl?: string;
    sourceUpdatedAt?: string;
    fetchedAt?: string;
    classificationBasis?: string;
  };
  website?: string;
  phone?: string;
}

export interface TractCentroid {
  geoid: string; // 11-digit: SS CCC TTTTTT
  lat: number;
  lon: number;
}

export interface TractDemographics {
  geoid: string;
  medianHomeValue: number | null;
  medianHouseholdIncome: number | null;
  medianGrossRent: number | null;
  population: number | null;
  pctBachelorsPlus: number | null;
}

/** Catchment-blended demographics for a single store. */
export interface CatchmentDemographics {
  medianHomeValue: number | null;
  medianHouseholdIncome: number | null;
  medianGrossRent: number | null;
  pctBachelorsPlus: number | null;
  tractCount: number;
  population: number;
}

export type FactorKey =
  | "medianHomeValue"
  | "medianHouseholdIncome"
  | "pctBachelorsPlus"
  | "medianGrossRent";

export interface FactorScore {
  value: number | null; // raw blended value
  normalized: number; // 0..100
  weight: number; // 0..1
  contribution: number; // points toward total (normalized * weight)
}

export interface GoodsScore {
  total: number; // 0..100
  factors: Record<FactorKey, FactorScore>;
  catchment: { tractCount: number; population: number };
}

/** A store committed to this repository, with the neighborhood figures of the first score. Data scripts only. */
export interface SourceStore extends Store {
  distanceMiles: number;
  score: GoodsScore;
  closure?: 'permanent' | 'temporary';
}

/** The Thrift score as lists carry it (lib/store-score.ts). */
export interface StoreScore {
  /** 0 to 100, or null with too few ratings to say. */
  total: number | null;
  /** Always a number, for putting lists in order. */
  sort: number;
  /** Each part's own 0 to 100 points, or null when we know nothing about it. */
  parts: Record<PartKey, number | null>;
}

/** A store as every page and list shows it. */
export interface ScoredStore extends Store {
  distanceMiles: number;
  score: StoreScore;
  /** Set for every store of the database. */
  cid?: string;
  /** Kept when the address would give another store the same page, or when a listing is spelled differently now. */
  slug?: string;
  /** An independent shop rooted in one area. */
  local?: boolean;
  zip?: string;
  /** What kind of shop: "Consignment shop". */
  category?: string;
  rating?: number;
  reviewCount?: number;
  /** We hold a photo of it (lib/store-photo.ts). */
  photo?: boolean;
  /** Days (0 = Monday) whose hours are a holiday's, not the usual ones. */
  holidays?: number[];
  /** Not found on the last check. It keeps a page, out of every list. */
  unlisted?: boolean;
  // True once reverse-geocode enrichment has run for this store (server-side or
  // via /api/enrich). Lets the card show a title placeholder until the
  // neighborhood resolves, instead of flashing a provisional value.
  enriched?: boolean;
  /** Closed stores keep a page and nothing else. */
  closure?: 'permanent' | 'temporary';
}

export interface StoreQuery {
  lat: number;
  lon: number;
  radiusMiles: number;
}

/**
 * The single closest Goodwill to a search center, returned when nothing falls
 * within the requested radius. Lets the UI point a user in a coverage gap (rural
 * counties, remote areas) at the nearest real store instead of a dead end.
 */
export interface NearestHint {
  name: string;
  locality?: string;
  region?: string;
  distanceMiles: number;
  location: LatLng;
}
