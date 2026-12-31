import data from "@/data/examples/enriched-stores.json";
import type { Enrichment, ListedStore } from "@/lib/enriched-store";
import type { ReviewProfile } from "@/lib/review-profiles";

export type Nearby = Pick<ListedStore, "cid" | "name" | "street" | "city" | "location" | "placeId" | "rating" | "reviewCount" | "openingHours" | "image" | "sourceUpdatedAt"> & { local: boolean; miles: number };
export type Example = { store: ListedStore; local: boolean; timezone: string; text?: Enrichment; reviewProfiles?: ReviewProfile[]; nearby: Nearby[] };
const FULL = data as unknown as Record<string, Example>;
const BASE = FULL["ob-thrift-ocean-beach"];
/** The same shop with parts taken away, to see that the page closes up around what is missing. */
export const EXAMPLES: Record<string, Example> = {
  ...FULL,
  "photo-expired": { ...BASE, store: { ...BASE.store, image: "https://lh3.googleusercontent.com/p/expired=w408-h408-k-no" }, nearby: BASE.nearby.map(other => ({ ...other, image: undefined })) },
  "name-and-street-only": { ...BASE, text: undefined, reviewProfiles: undefined, nearby: [], store: { cid: BASE.store.cid, name: BASE.store.name, street: BASE.store.street, city: BASE.store.city, region: BASE.store.region, zip: BASE.store.zip, location: BASE.store.location } as ListedStore },
};
