/** What the local shop rules read. Works on pulled listings and on published stores. */
export type ShopIdentity = {name: string; website?: string; region?: string};

/** Groups with shops in several states, for data that covers too small an area to show it. */
const CHAINS = /\b(goodwill|salvation army|savers|value village|unique thrift|buffalo exchange|plato'?s closet|once upon a child|clothes mentor|style encore|uptown cheapskate|kid to kid|crossroads trading|deseret industries|out of the closet|arc thrift|2nd ave(nue)? thrift|red white & blue thrift|(st\.?|saint) vincent de paul|habitat for humanity|re-?store$|volunteers of america|voa thrift|boys and girls ranch|family thrift center|amvets|cancer society|discovery shop|fashionphile|rhea lana'?s|navy marine corps|my sister'?s closet|half price books|play it again sports|music go round|gamestop|the realreal|2nd street)\b/i;
/** Sites many unrelated shops use as their web address. */
const SHARED_SITES = /(^|\.)(facebook|instagram|ebay|etsy|google|linktr|square|wixsite|weebly|shopify|poshmark|depop|yelp|business)\./;
/** A family with a few shops nearby is still local. */
const LOCAL_LIMIT = 4;

const nameKey = (name: string) => name.toLowerCase().split(/\s[-–|@]\s|,| of /)[0].replace(/[^a-z0-9& ]/g, '').trim();
function siteKey(website?: string): string | null {
  try {
    const host = new URL(website ?? '').hostname.toLowerCase();
    return SHARED_SITES.test(`${host}.`) ? null : host.replace(/^www\./, '');
  } catch { return null; }
}

/** Reads every listing once and returns the test for "independent, and rooted in one area". */
export function localShopTest(all: readonly ShopIdentity[]): (shop: ShopIdentity) => boolean {
  const groups = new Map<string, {count: number; regions: Set<string>}>();
  for (const shop of all) {
    const site = siteKey(shop.website);
    if (!site) continue;
    const group = groups.get(site) ?? {count: 0, regions: new Set<string>()};
    group.count++;
    if (shop.region) group.regions.add(shop.region);
    groups.set(site, group);
  }
  return shop => {
    if (CHAINS.test(shop.name) || CHAINS.test(nameKey(shop.name))) return false;
    const site = siteKey(shop.website), group = site ? groups.get(site) : undefined;
    return !group || (group.count <= LOCAL_LIMIT && group.regions.size <= 1);
  };
}

/**
 * How much closer a local shop counts when a list is put in order. The distance shown stays
 * the real one. Free for every local shop; a paid spot would be a separate, labeled rule.
 */
export const LOCAL_DISTANCE_FACTOR = 0.7;
/** A long way off, 30% is too much of a detour, so the head start stops here. */
const MOST_MILES_AHEAD = 2;

export function localFirst<T>(shops: readonly T[], miles: (shop: T) => number, isLocal: (shop: T) => boolean): T[] {
  const rank = (shop: T) => {
    const real = miles(shop);
    return isLocal(shop) ? Math.max(real * LOCAL_DISTANCE_FACTOR, real - MOST_MILES_AHEAD) : real;
  };
  return [...shops].sort((a, b) => rank(a) - rank(b));
}
