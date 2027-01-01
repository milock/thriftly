import tzLookup from 'tz-lookup';
import {holidayDays, type Enrichment, type ListedStore} from '@/lib/enriched-store';
import {parseHours} from '@/lib/hours';
import {shortName} from '@/lib/listed-store';
import {combinedRating} from '@/lib/review-profiles';
import {storeBrandId} from '@/lib/brands';
import {duplicateKey, type buildDatabase} from '@/lib/listing-database';
import {localShopTest} from '@/lib/local-shops';
import {storeLabel, storeSlug} from '@/lib/store-link';
import {storeNeighborhood, tidyPlace, tidyStoreName} from '@/lib/store-name';
import {computeThriftScore, type ScoreInput, type SiteRating} from '@/lib/store-score';
import type {ScoredStore, SourceStore, StoreScore} from '@/lib/types';
import {toStateAbbr} from '@/lib/us-states';

/**
 * The stores the site shows, made from the pulled listings. scripts/build-site-stores.ts writes
 * them to data/site before every build on Vercel. Nothing here is committed: the repository is
 * public and the listings are not.
 */
export type SiteStores = {
  /** Date of the newest listing. */
  updatedAt: string | null;
  open: ScoredStore[];
  closed: ScoredStore[];
  /** Pages for stores that the last check did not find. In no list and no search engine. */
  unlisted: ScoredStore[];
  /** Page addresses of stores that turned out to be another one, and where they lead. */
  moved: Record<string, string>;
};

/** What only a store's own page shows. */
export type StoreDetail = Pick<ListedStore, 'additionalCategories' | 'ratingDistribution' | 'reviewTopics' | 'description' | 'attributes' | 'photoCount' | 'sourceUpdatedAt' | 'notOffered'> & {/** Each site's own rating, only for stores that are on both. */ ratedOn?: {google: SiteRating; yelp: SiteRating}; text?: Enrichment; /** What its photo shows, in English. */ photoWords?: string};
export type StoreDetails = Record<string, StoreDetail>;

/** The file that holds a store's details, so that a page reads 100 stores and not 26,000. */
export function detailFile(id: string): string {
  let hash = 0;
  for (const letter of id) hash = Math.imul(hash, 31) + letter.charCodeAt(0) >>> 0;
  return (hash % 256).toString(16).padStart(2, '0');
}

export function siteScore(input: ScoreInput): StoreScore {
  const {total, sortValue, parts} = computeThriftScore(input), tenth = (value: number) => Math.round(value * 10) / 10;
  const points = ({known, points}: {known: boolean; points: number}) => known ? tenth(points) : null;
  return {total: total === null ? null : tenth(total), sort: tenth(sortValue), parts: Object.fromEntries(Object.entries(parts).map(([key, part]) => [key, points(part)])) as StoreScore['parts']};
}

const BRAND_NAMES: [id: string, name: string, pattern: RegExp][] = [
  ['goodwill', 'Goodwill', /\bgoodwill\b/i],
  ['salvation-army', 'The Salvation Army', /\bsalvation army\b/i],
  ['savers', 'Savers', /\b(savers|value village)\b/i],
  ['buffalo-exchange', 'Buffalo Exchange', /\bbuffalo exchange\b/i],
  ['out-of-the-closet', 'Out of the Closet', /\bout of the closet\b/i],
];
/** Other charities and shops with one of the names in theirs. */
const OTHER_GROUPS = /rescue mission|union mission|\b(near|by|behind|next to|across from) (the )?(goodwill|savers|salvation)/i;
export function brandOf(name: string): {id: string; name: string} | null {
  const brand = OTHER_GROUPS.test(name) ? undefined : BRAND_NAMES.find(([, , pattern]) => pattern.test(name));
  return brand ? {id: brand[0], name: brand[1]} : null;
}

const isoDate = (value?: string) => value?.replace(' +00:00', 'Z').replace(' ', 'T');
const present = <T extends object>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined && field !== null && field !== '')) as T;

export function toSiteStore(listing: ListedStore & {local: boolean}, {known, photo, area, yelp}: {known?: SourceStore; photo: boolean; area?: number | null; yelp?: SiteRating}): ScoredStore {
  const {lat, lon} = listing.location, timezone = tzLookup(lat, lon), brand = brandOf(listing.name);
  const openingHours = parseHours(listing.openingHours) ? listing.openingHours : known?.openingHours;
  const holidays = openingHours === listing.openingHours ? holidayDays(listing.sourceUpdatedAt, timezone, openingHours) : [];
  const rated = combinedRating([{site: 'Google', rating: listing.rating, count: listing.reviewCount}, {site: 'Yelp', ...yelp}]);
  const outlet = known?.facilityType === 'outlet' || /\b(outlet|bins)\b/i.test(listing.name) && brand?.id === 'goodwill';
  const tags = Object.fromEntries(['store_categories', 'operator'].flatMap(key => known?.sourceTags?.[key] ? [[key, known.sourceTags[key]]] : []));
  return present<ScoredStore>({
    id: known?.id ?? `google/${listing.cid}`,
    cid: listing.cid,
    slug: known && storeSlug({...known, name: known.name}),
    name: shortName({name: tidyStoreName(listing.name), city: listing.city}),
    googlePlaceId: listing.placeId,
    brandId: brand?.id,
    operatorType: listing.local ? 'independent' : 'chain',
    local: listing.local || undefined,
    category: listing.category,
    location: {lat, lon},
    street: tidyPlace(listing.street), neighborhood: storeNeighborhood(listing), locality: tidyPlace(listing.city), region: toStateAbbr(listing.region) ?? listing.region, zip: listing.zip,
    phone: listing.phone ?? known?.phone, website: listing.website ?? known?.website,
    openingHours, hoursSource: openingHours && openingHours !== listing.openingHours ? known?.hoursSource : undefined, holidays: holidays.length ? holidays : undefined, timezone,
    facilityType: outlet ? 'outlet' : 'retail',
    sourceTags: Object.keys(tags).length ? tags : undefined,
    rating: rated ? Math.round(rated.rating * 10) / 10 : undefined, reviewCount: rated?.count,
    photo: photo || undefined,
    score: siteScore({...listing, hours: parseHours(openingHours), holidayDays: holidays, area, yelp}),
    distanceMiles: 0,
  });
}

/** Only the score needs these, and only for access. */
const accessOnly = (lacks?: Record<string, string[]>) => lacks?.accessibility?.length ? {accessibility: lacks.accessibility} : undefined;

export const toDetail = (listing: ListedStore, text?: Enrichment, photoWords?: string, yelp?: SiteRating): StoreDetail => present<StoreDetail>({
  ratedOn: yelp && listing.rating && listing.reviewCount ? {google: {rating: listing.rating, count: listing.reviewCount}, yelp: {rating: yelp.rating, count: yelp.count}} : undefined,
  additionalCategories: listing.additionalCategories, ratingDistribution: listing.ratingDistribution, reviewTopics: listing.reviewTopics,
  description: listing.description, attributes: listing.attributes, notOffered: accessOnly(listing.notOffered), photoCount: listing.photoCount, sourceUpdatedAt: isoDate(listing.sourceUpdatedAt), text, photoWords,
});

/** The rule for "local" (lib/local-shops.ts) for the committed stores. */
export function sourceLocalTest(stores: readonly SourceStore[]): (store: SourceStore) => boolean {
  const test = localShopTest(stores);
  return store => !storeBrandId(store) && test({...store, name: storeLabel(store)});
}

/** A committed store as the site shows it when no listing goes with it. */
export function fromSource(store: SourceStore, facts: ScoreInput = {}): ScoredStore {
  const {score: _score, sourceTags, ...rest} = store;
  return {...rest, sourceTags, ...(sourceTags?.['addr:postcode'] ? {zip: sourceTags['addr:postcode']} : {}), score: siteScore({hours: parseHours(store.openingHours), area: _score?.total, ...facts})};
}

type Input = {
  listings: ReadonlyMap<string, ListedStore>;
  database: ReturnType<typeof buildDatabase>;
  source: {open: readonly SourceStore[]; closed: readonly SourceStore[]};
  summaries: ReadonlyMap<string, Enrichment>;
  photos: ReadonlySet<string>;
  photoWords?: ReadonlyMap<string, string>;
  /** Yelp ratings by listing number. */
  yelp?: ReadonlyMap<string, SiteRating>;
  areaOf?: (place: ScoredStore['location']) => number | null;
};

/** Joins the database with the stores the site already had, so that their pages keep their addresses. */
export function makeSiteStores({listings, database, source, summaries, photos, photoWords, yelp, areaOf}: Input): {site: SiteStores; details: StoreDetails} {
  const details: StoreDetails = {}, site: SiteStores = {updatedAt: null, open: [], closed: [], unlisted: [], moved: {}};
  const decisions = new Map(database.decisions.map(decision => [decision.id, decision]));
  const standing = new Map(database.stores.map(listing => [duplicateKey(listing), listing]));
  const known = new Map<string, SourceStore>(), gone: {store: SourceStore; into?: string}[] = [];
  const held = new Set<string>();
  const add = (list: ScoredStore[], listing: ListedStore & {local: boolean}, from?: SourceStore, more: Partial<ScoredStore> = {}) => {
    const store = {...toSiteStore(listing, {known: from, photo: photos.has(listing.cid), area: areaOf?.(listing.location), yelp: yelp?.get(listing.cid)}), ...more};
    list.push(store);
    details[store.id] = toDetail(listing, summaries.get(listing.cid), photos.has(listing.cid) ? photoWords?.get(listing.cid) : undefined, yelp?.get(listing.cid));
  };
  for (const store of [...source.open, ...source.closed]) {
    const decision = decisions.get(store.id), found = decision?.cid ? listings.get(decision.cid) : undefined;
    const outcome = decision?.outcome;
    if (found && (outcome === 'remove-closed' || outcome === 'hold-temporarily-closed')) {
      held.add(found.cid);
      add(site.closed, {...found, local: false}, store, {closure: outcome === 'remove-closed' ? 'permanent' : 'temporary'});
    } else if (found && outcome === 'keep' && standing.has(duplicateKey(found))) {
      const {cid} = standing.get(duplicateKey(found))!;
      // Two of our stores can be one shop. The first keeps its page and the second leads there.
      if (known.has(cid)) gone.push({store, into: cid}); else known.set(cid, store);
    } else {
      if (outcome === 'check-not-a-shop') held.add(found!.cid);
      gone.push({store});
    }
  }
  for (const listing of database.stores) if (!held.has(listing.cid)) add(site.open, listing, known.get(listing.cid));
  // A store that closed after the site listed it keeps its page, which says so. When the same shop
  // has a newer listing that is open, the old address leads there.
  const replaced: {slug: string; into: string}[] = [];
  for (const listing of listings.values()) {
    const closure = listing.status === 'closed_forever' ? 'permanent' : listing.status === 'temporarily_closed' ? 'temporary' : null;
    if (!closure || !listing.closedSince || held.has(listing.cid)) continue;
    const newer = standing.get(duplicateKey(listing));
    if (newer) replaced.push({slug: storeSlug(toSiteStore({...listing, local: false}, {photo: false})), into: newer.cid});
    else add(site.closed, {...listing, local: false}, undefined, {closure});
  }
  // One address on the site for each store: known stores first, then the most rated.
  // Ratings elsewhere are left out here: they come and go, and an address has to stay.
  const used = new Map<string, string>(), onGoogle = (store: ScoredStore) => details[store.id]?.ratedOn?.google.count ?? store.reviewCount ?? 0;
  for (const store of [...site.closed, ...site.open].sort((a, b) => Number(!!b.slug) - Number(!!a.slug) || onGoogle(b) - onGoogle(a) || a.id.localeCompare(b.id))) {
    const base = store.slug ?? storeSlug(store);
    let slug = base;
    for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
    used.set(slug, store.cid!);
    if (slug === storeSlug({...store, slug: undefined})) delete store.slug; else store.slug = slug;
  }
  const isLocal = sourceLocalTest(source.open);
  const slugOf = new Map([...used].map(([slug, cid]) => [cid, slug]));
  for (const {store, into} of gone) {
    const slug = storeSlug(store);
    if (used.has(slug)) continue;
    if (into) site.moved[slug] = slugOf.get(into)!; else site.unlisted.push({...fromSource(store), ...(isLocal(store) ? {local: true} : {}), unlisted: true});
  }
  for (const {slug, into} of replaced) if (!used.has(slug) && slugOf.has(into)) site.moved[slug] = slugOf.get(into)!;
  site.updatedAt = Object.values(details).map(detail => detail.sourceUpdatedAt ?? '').sort().at(-1) || null;
  return {site, details};
}
