/** A shop's page on a site where people review or show it. Rating and count only where the site gives them. */
export type ReviewProfile = {site: string; url: string; rating?: number; count?: number; checkedAt: string};

/**
 * The reviews tab of one place on Google Maps. A place ID holds two numbers that Maps uses in
 * its own links, so this needs no lookup. The short search.google.com address no longer works.
 */
export function googleReviewsUrl(placeId: string): string {
  const bytes = Buffer.from(placeId, 'base64url');
  // 18 bytes of numbers with a marker before each. Anything else is another kind of ID.
  if (bytes.length !== 20 || bytes[2] !== 0x09 || bytes[11] !== 0x11) return `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`;
  const id = `0x${bytes.readBigUInt64LE(3).toString(16)}:0x${bytes.readBigUInt64LE(12).toString(16)}`;
  return `https://www.google.com/maps/place//data=!4m4!3m3!1s${id}!9m1!1b1`;
}

/**
 * One rating from every site that gives a rating and a count. Each review weighs the same, so a
 * site with many reviews counts for more. Sites that repeat another's reviews, as MapQuest does
 * with Yelp's, must be left out of the list.
 */
export function combinedRating(profiles: readonly Pick<ReviewProfile, 'site' | 'rating' | 'count'>[]): {rating: number; count: number; sites: string[]} | null {
  const rated = profiles.filter((profile): profile is {site: string; rating: number; count: number} => Boolean(profile.rating && profile.count));
  const count = rated.reduce((sum, profile) => sum + profile.count, 0);
  if (!count) return null;
  return {rating: rated.reduce((sum, profile) => sum + profile.rating * profile.count, 0) / count, count, sites: rated.map(profile => profile.site)};
}

/** Yelp's search for one shop at its address. Searching works for every store, and a Yelp page's own address is not known for most. */
export function yelpUrl(store: {name: string; street?: string; locality?: string; region?: string; zip?: string}): string {
  const near = [store.street, store.locality, [store.region, store.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return `https://www.yelp.com/search?${new URLSearchParams({find_desc: store.name, find_loc: near})}`;
}
