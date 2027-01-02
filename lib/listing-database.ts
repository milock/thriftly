import {haversineMiles} from '@/lib/distance';
import type {ListedStore} from '@/lib/enriched-store';
import {localShopTest} from '@/lib/local-shops';
import {tidyStoreName} from '@/lib/store-name';

/**
 * Turns pulled listings into the store database: which are secondhand shops, which are open
 * for business, which of our current stores they are, and what should happen to the rest.
 */

const RESALE = new Set(['Thrift store', 'Second hand store', 'Consignment shop', 'Used clothing store', 'Vintage clothing store']);
/** Shops that sell secondhand under another main heading, when a second heading or the name says so. */
const NEIGHBORS = /^(clothing|women's clothing|men's clothing|children's clothing|children's|baby|shoe|discount|general|variety|home goods|furniture|used furniture|antique|antique furniture|gift|toy|outlet|collectibles|book|used book|bridal|costume) (store|shop)$|^(store|boutique|warehouse|flea market|non-profit organization|charity|social services organization|donations center|association \/ organization|religious organization|church|community center)$/i;
const RESALE_NAME = /thrift|consign|re-?sale|second ?hand|2nd ?hand|pre-?(owned|loved)|gently used|vintage|goodwill|salvation army|savers|value village|\bre-?store\b|habitat for humanity|buffalo exchange|crossroads trading|plato'?s closet|once upon a child|clothes mentor|style encore|uptown cheapskate|kid to kid|children'?s orchard|opportunity shop|hospice shop|bargain (box|barn|basement)/i;
/** Places that carry a chain's or charity's name and sell nothing. */
const NOT_A_SHOP = /drop.?off|donation (site|bin|box|express|trailer|center only)|donations? only|attended donation|\bADC\b|career|job (center|training)|training center|corporate|headquarters|administrat|\boffices?\b|bus stop|fire station|cemetery|\bEMS\b|warehouse only|distribution center/i;
/** Names that mean a thrift shop wherever the main heading is a kind of store. */
const SHOP_BRANDS = /goodwill|salvation army|savers|value village|buffalo exchange/i;
const SELLS = /store|shop|thrift|outlet|boutique|bins/i;

export type Verdict = 'shop' | 'unclear' | 'not-a-shop';
export function shopVerdict(listing: Pick<ListedStore, 'name' | 'category' | 'additionalCategories'>): Verdict {
  const main = listing.category ?? '', others = listing.additionalCategories ?? [];
  const alsoResale = others.filter(category => RESALE.has(category)).length;
  if (NOT_A_SHOP.test(listing.name) && !SELLS.test(listing.name)) return 'not-a-shop';
  if (RESALE.has(main)) return 'shop';
  if (!NEIGHBORS.test(main)) return alsoResale && RESALE_NAME.test(listing.name) && SELLS.test(listing.name) ? 'unclear' : 'not-a-shop';
  if (RESALE_NAME.test(listing.name) && (alsoResale > 0 || SELLS.test(listing.name))) return 'shop';
  if (SHOP_BRANDS.test(listing.name) && /store$/i.test(main)) return 'shop';
  return alsoResale >= 2 ? 'shop' : alsoResale ? 'unclear' : 'not-a-shop';
}

/** Words that owners and visitors use for goods that had an owner before. "Donate" alone can mean money, and "used to" means nothing. */
const SECONDHAND = /thrift|consign|re-?sale|re-?sell|second ?hand|2nd ?hand|pre-?(owned|loved)|gently (used|worn)|\bused (cloth|furniture|books?|items|goods|toys?|stuff|things|building|appliances|gear|shoes|records|games|designer|bridal|wedding|dresses|kids|baby|children|household|home)|re-?store\b/i;
/** Also a style of new goods, so one mention is not enough. */
const VINTAGE = /vintage/i;
const ANTIQUES = /^antique (furniture )?store$/i;
/** A charity's listing can be its office or shelter. Visitors have to mention the shop. */
const CHARITIES = /^(non-profit organization|charity|social services organization|donations center|association \/ organization|community center)$/i;
/** Other headings where a secondhand shop often sits. Gifts, costumes, overstock and flea markets stay out: most sell new goods, or are not one shop. */
const SECONDHAND_HEADINGS = /^((women's |men's |children's |baby )?clothing|children's|baby|shoe|general|variety|home goods|home improvement|building materials|furniture|used furniture|book|used book|toy|bridal) (store|shop)$|^(store|boutique|warehouse)$/i;
/** Brands that sell new goods under a resale heading. */
const SELLS_NEW = /free people|\bfp movement|anthropologie|urban outfitters|\blevi'?s|\blee\b|wrangler|^reformation$|trina turk|fred segal|kona bay hawaii|kiriko made/i;
/** With fewer ratings than this, too few people have said what a shop sells. */
const ENOUGH_RATINGS = 20;
/** An unclear listing that its own text or its visitors call secondhand. */
export function sellsSecondhand({name, category = '', description = '', reviewTopics = {}, reviewCount = 0}: Pick<ListedStore, 'name' | 'category' | 'description' | 'reviewTopics' | 'reviewCount'>): boolean {
  if (reviewCount < ENOUGH_RATINGS || SELLS_NEW.test(name)) return false;
  const visitors = Object.keys(reviewTopics).join('\n'), said = [name, description, visitors];
  if (CHARITIES.test(category)) return SECONDHAND.test(visitors) || VINTAGE.test(visitors);
  if (ANTIQUES.test(category)) return said.some(text => SECONDHAND.test(text) || VINTAGE.test(text));
  return SECONDHAND_HEADINGS.test(category) && (said.some(text => SECONDHAND.test(text)) || said.filter(text => VINTAGE.test(text)).length > 1);
}

export type Standing = 'open' | 'temporarily-closed' | 'closed' | 'unproven';
/** A listing with no status is often a home seller or a stray pin. It counts only with some sign of life. */
export function standing(listing: ListedStore): Standing {
  if (listing.status === 'closed_forever') return 'closed';
  if (listing.status === 'temporarily_closed') return 'temporarily-closed';
  if (!listing.street || !/\d/.test(listing.street)) return 'unproven';
  return listing.openingHours || (listing.reviewCount ?? 0) >= 5 ? 'open' : 'unproven';
}

const SHORT: Record<string, string> = {street: 'st', avenue: 'ave', boulevard: 'blvd', road: 'rd', drive: 'dr', highway: 'hwy', parkway: 'pkwy', lane: 'ln', court: 'ct', place: 'pl', north: 'n', south: 's', east: 'e', west: 'w', northeast: 'ne', northwest: 'nw', southeast: 'se', southwest: 'sw', suite: 'ste', unit: 'ste'};
/** House number and street, written one way, without the suite. */
export function streetKey(street?: string): string | null {
  const words = (street ?? '').toLowerCase().replace(/#/g, ' ste ').replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean).map(word => SHORT[word] ?? word);
  const suite = words.indexOf('ste');
  const kept = suite > 1 ? words.slice(0, suite) : words;
  return /^\d/.test(kept[0] ?? '') && kept.length > 1 ? kept.join(' ') : null;
}

const brand = (name: string) => name.toLowerCase().match(/goodwill|savers|value village|unique|buffalo exchange|salvation army|2nd ave/)?.[0] ?? name.toLowerCase().split(/\W+/).filter(word => word.length > 3 && !/thrift|store|shop/.test(word))[0];

export type CurrentStore = {id: string; name: string; location: {lat: number; lon: number}; street?: string; locality?: string; placeId?: string};
/** `closed` only when it is safe to say the shop itself is gone, not an office or an old listing at its door. */
export type Match = {how: 'google-id' | 'address' | 'pin' | 'looked-up'; listing: ListedStore; closed: boolean};

/** Listings by place, for finding the ones around a point. */
function around(listings: readonly ListedStore[]) {
  const cells = new Map<string, ListedStore[]>();
  const cell = (lat: number, lon: number) => `${Math.round(lat * 50)},${Math.round(lon * 50)}`;
  for (const listing of listings) {
    if (!Number.isFinite(listing.location?.lat)) continue;
    const key = cell(listing.location.lat, listing.location.lon);
    cells.set(key, [...cells.get(key) ?? [], listing]);
  }
  return ({lat, lon}: {lat: number; lon: number}) => [-1, 0, 1].flatMap(i => [-1, 0, 1].flatMap(j => cells.get(`${Math.round(lat * 50) + i},${Math.round(lon * 50) + j}`) ?? []));
}

const digits = (street?: string) => street?.match(/\d+/)?.[0];
/**
 * A look-up asked for this very address, so the answer may spell the street another way or sit
 * far from our pin. It still has to be the same brand, house number and city.
 */
function answers(store: CurrentStore, listing: ListedStore): boolean {
  const wanted = brand(store.name), number = digits(store.street);
  return Boolean(wanted && number) && listing.name.toLowerCase().includes(wanted) && digits(listing.street) === number
    && (haversineMiles(store.location, listing.location) < 1 || Boolean(store.locality) && listing.city?.toLowerCase() === store.locality!.toLowerCase());
}

/** `lookedUp` holds what a search for one of our stores found, by our store's ID. */
export function matcher(listings: readonly ListedStore[], lookedUp: ReadonlyMap<string, ListedStore> = new Map()) {
  const byPlace = new Map(listings.filter(listing => listing.placeId).map(listing => [listing.placeId, listing]));
  const near = around(listings);
  return (store: CurrentStore): Match | null => {
    const wanted = brand(store.name), street = streetKey(store.street), number = street?.split(' ')[0];
    const sameNumber = (listing: ListedStore) => Boolean(number) && streetKey(listing.street)?.split(' ')[0] === number;
    const candidates = near(store.location).filter(listing => wanted && listing.name.toLowerCase().includes(wanted))
      .map(listing => ({listing, miles: haversineMiles(store.location, listing.location), shop: shopVerdict(listing) === 'shop'}))
      // A shop before the donation door beside it, and a working listing before a dead one.
      .sort((a, b) => Number(b.shop) - Number(a.shop) || Number(standing(b.listing) === 'open') - Number(standing(a.listing) === 'open') || a.miles - b.miles);
    const result = (how: Match['how'], listing: ListedStore): Match => ({how, listing, closed: standing(listing) === 'closed' && shopVerdict(listing) === 'shop' && sameNumber(listing)
      && !candidates.some(other => other.listing !== listing && other.miles < 0.5 && sameNumber(other.listing) && standing(other.listing) !== 'closed')});
    const known = store.placeId ? byPlace.get(store.placeId) : undefined;
    if (known) return result('google-id', known);
    const sameDoor = street ? candidates.find(({listing, miles}) => miles < 1 && streetKey(listing.street) === street) : undefined;
    if (sameDoor) return result('address', sameDoor.listing);
    // Nearly on the same spot with the same house number, written differently.
    const samePin = candidates.find(({listing, miles}) => miles < 0.06 && sameNumber(listing));
    if (samePin) return result('pin', samePin.listing);
    const answer = lookedUp.get(store.id);
    return answer && answers(store, answer) ? {how: 'looked-up', listing: answer, closed: standing(answer) === 'closed' && shopVerdict(answer) === 'shop'
      && !near(answer.location).some(other => other.cid !== answer.cid && other.name.toLowerCase().includes(wanted!) && digits(other.street) === digits(answer.street) && standing(other) !== 'closed')} : null;
  };
}

/** The same for every listing of one shop. */
export function duplicateKey(listing: ListedStore): string {
  const street = streetKey(listing.street);
  return street ? `${street}|${listing.zip ?? listing.city}|${brand(listing.name) ?? listing.name}` : listing.cid;
}

/** One shop can hold several listings. The one with the most ratings stands for all of them. */
export function mergeDuplicates(listings: readonly ListedStore[]): ListedStore[] {
  const best = new Map<string, ListedStore>();
  for (const listing of listings) {
    const key = duplicateKey(listing), held = best.get(key);
    if (!held || (listing.reviewCount ?? 0) > (held.reviewCount ?? 0)) best.set(key, listing);
  }
  return [...best.values()];
}

export type Outcome = 'keep' | 'remove-closed' | 'hold-temporarily-closed' | 'check-not-a-shop' | 'look-up';
export function buildDatabase(listings: readonly ListedStore[], current: readonly CurrentStore[], lookedUp?: ReadonlyMap<string, ListedStore>) {
  const isLocal = localShopTest(listings);
  const match = matcher(listings, lookedUp);
  const taken = new Set<string>();
  const decisions = current.map(store => {
    const found = match(store);
    if (!found) return {id: store.id, outcome: 'look-up' as Outcome};
    taken.add(found.listing.cid);
    const state = standing(found.listing);
    const outcome: Outcome = found.closed ? 'remove-closed' : state === 'closed' ? 'look-up' : state === 'temporarily-closed' ? 'hold-temporarily-closed' : shopVerdict(found.listing) === 'not-a-shop' ? 'check-not-a-shop' : 'keep';
    return {id: store.id, outcome, how: found.how, cid: found.listing.cid};
  });
  const working = listings.filter(listing => standing(listing) === 'open');
  const sure = mergeDuplicates(working.filter(listing => taken.has(listing.cid) || shopVerdict(listing) === 'shop')), held = new Set(sure.map(duplicateKey));
  const unclear = working.filter(listing => !taken.has(listing.cid) && shopVerdict(listing) === 'unclear');
  // A second listing of a shop we are sure of never takes its place, or its page would move.
  const shops = [...sure, ...mergeDuplicates(unclear.filter(listing => sellsSecondhand(listing) && !held.has(duplicateKey(listing))))];
  const stores = shops.map(listing => ({...listing, name: tidyStoreName(listing.name), local: isLocal(listing), isNew: !taken.has(listing.cid)}));
  return {stores, decisions, unclear: unclear.filter(listing => !sellsSecondhand(listing))};
}
