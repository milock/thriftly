/**
 * Names typed entirely in capitals, written the usual way: "MIDWAY THRIFT STORE" becomes
 * "Midway Thrift Store". A name with any lowercase letter is the shop's own choice and stays.
 * So does a single word, which is usually a brand's styling. The word lists come from how
 * 45,000 other shop names write the same words.
 */
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'in', 'n', 'of', 'on', 'or', 'the', 'to', 'with', 'y', 'de', 'del', 'la', 'el']);
/** Words of up to three letters that are words. Any other this short is taken for initials. */
const SHORT_WORDS = new Set('air al ash ava bar be co cul eco em est fig guy hut inc jer los mas ooh pig ray rey sac tru un all any art bag bay bed bee big bin box boy buy can car cat cow cup cut day dig dog dr eat elm end era eye fab fan far fit fly fox fun fur gem get go god gym hat her hey hip his hot hub i ice if ink inn is it its jay jim joe joy key kid ko lee lil log lot low lux mad man map max may me men mia mix mob mom mr mrs ms my new no not now nu oak odd off oh ok old one our out own pat pet pop pre pro rad rag ran re red rob rod row roy sam san saw sea see set she shy sky so son spa st sue sun tag ted ten tex tim tin tip toe tom too top toy try tub two up us use van vic war way we wow yes you zen zoo ave ctr hwy mkt'.split(' '));
/** Longer initials, and short words that shops write in capitals. */
const INITIALS = new Set(['AMVETS', 'YMCA', 'YWCA', 'SPCA', 'ASPCA', 'NSFW', 'IRCS', 'ACLS', 'TCSI', 'COMC', 'LASI', 'SYTA']);
const NO_VOWELS_BUT_WORDS = new Set(['BLVD', 'CTR', 'MKT', 'HWY', 'ST', 'MR', 'MRS', 'MS', 'DR']);
const ONE_WORD = /^(goodwill|savers|thrift|vintage|consignment|resale)$/i;

const first = (word: string) => word.charAt(0) + word.slice(1).toLowerCase();
function word(text: string, edge: 'first' | 'last' | null): string {
  const plain = text.toLowerCase();
  // At the end of a name it is Los Angeles, not the article.
  if (edge === 'last' && text === 'LA') return text;
  if (!edge && SMALL.has(plain)) return plain;
  if (INITIALS.has(text)) return text;
  if (text.length > 1 && !/[AEIOUY]/.test(text) && !NO_VOWELS_BUT_WORDS.has(text)) return text;
  if (text.length > 1 && text.length <= 3 && !SMALL.has(plain) && !SHORT_WORDS.has(plain)) return text;
  return first(text);
}

export function tidyStoreName(name: string): string {
  if (/\p{Ll}/u.test(name) || !/\p{Lu}{2}/u.test(name)) return name;
  if (!/\s/.test(name.trim()) && !ONE_WORD.test(name.trim())) return name;
  const parts = [...name.matchAll(/\S+/g)];
  return name.replace(/\S+/g, (chunk, at: number) => {
    const edge = at === parts[parts.length - 1].index ? 'last' : at === parts[0].index || /[-–:|(/]\s*$/.test(name.slice(0, at)) ? 'first' : null;
    // "(IN)" is a state.
    if (/^\([A-Z]{2}\)$/.test(chunk)) return chunk;
    if (/\.(COM|NET|ORG|SHOP|CO)\b/.test(chunk)) return first(chunk);
    // R&R, J&B, L.L.C.
    if (/^[^\p{L}]*\p{Lu}{1,2}([&.]\p{Lu}{1,2})+\.?[^\p{L}]*$/u.test(chunk)) return chunk;
    return chunk.replace(/(\d*)(\p{L}+)(?:(['’])(\p{L}+))?/gu, (_, digits: string, letters: string, mark: string | undefined, tail: string | undefined) => {
      // 2ND, 50S
      if (digits) return digits + (/^(ST|NDS?|RD|TH|S)$/.test(letters) ? letters.toLowerCase() : word(letters, 'first')) + (mark ? mark + tail!.toLowerCase() : '');
      if (!mark) return word(letters, edge);
      // O'BRIEN and D'ANGELO, but ANNA'S and DON'T
      return letters.length === 1 && tail!.length > 2 ? letters + mark + first(tail!) : word(letters, 'first') + mark + tail!.toLowerCase();
    });
  });
}

/** Some records carry stray spaces and commas: "Chandler ", "6031 Lima Rd. ". */
export const tidyPlace = (text = '') => text.replace(/\s+/g, ' ').replace(/^[ ,]+|[ ,]+$/g, '');

/** The neighborhood to name a store by, or nothing when it says no more than the town does. */
export function storeNeighborhood({neighborhood, city, region}: {neighborhood?: string; city?: string; region?: string}): string | undefined {
  const name = tidyPlace(neighborhood), plain = (text = '') => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!name || name.length > 30 || /\d|\b(council|ward|precinct|census|tract|planning|homeowners|subdivision|vicinity|division)\b/i.test(name)) return undefined;
  // "Goodwill in Central, Reno" helps nobody.
  if (/^((north|south)?(east|west)?|central|(north|south|east|west) central|historic district|business district)$/i.test(name)) return undefined;
  return [plain(city), plain(region), plain(`${city}${region}`), plain(`city of ${city}`)].includes(plain(name)) ? undefined : name;
}

/** "Williamsburg, Brooklyn", "Downtown Tulsa" and "Downtown Las Vegas" as people say them. */
export function areaPlace(neighborhood: string, town: string): string {
  if (neighborhood.toLowerCase().includes(town.toLowerCase())) return neighborhood;
  return /^(downtown|midtown|uptown)$/i.test(neighborhood) ? `${neighborhood} ${town}` : `${neighborhood}, ${town}`;
}

/** Where a store is, as said in a title or a photo's description: "Park Slope, Brooklyn, NY". */
export function storeWhere(store: {neighborhood?: string; locality?: string; region?: string}): string {
  const town = tidyPlace(store.locality);
  return [store.neighborhood && town ? areaPlace(store.neighborhood, town) : town, store.region].filter(Boolean).join(', ');
}
