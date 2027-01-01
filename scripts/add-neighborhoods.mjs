/**
 * Adds the neighborhoods from `fetch-dataforseo-stores.mjs --neighborhoods` to the listings we hold.
 * A listing names its own best. Where it only says "Manhattan" or "Southeast Portland", and where
 * it says nothing, a name from open map outlines is used: hoods/map.json, by listing number (cid).
 *   node scripts/add-neighborhoods.mjs && node scripts/listing-storage.mjs push-listings
 */
import {existsSync, readFileSync, writeFileSync} from 'node:fs';

const ROOT = '.cache/dataforseo', read = name => existsSync(`${ROOT}/${name}.json`) ? JSON.parse(readFileSync(`${ROOT}/${name}.json`, 'utf8')) : null;
const BROAD = /^(manhattan|brooklyn|queens|the bronx|(north|south)?(east|west)? ?(portland|washington|philadelphia|houston)|(north|south)(east|west)?( side)?)$/i;
const named = new Map(['us', 'goodwill'].flatMap(name => read(`hoods/${name}`)?.stores ?? []).map(store => [store.cid, store.neighborhood])), map = read('hoods/map') ?? {};
if (!named.size) throw new Error('Pull the neighborhoods first.');

for (const name of ['us', 'us-goodwill', 'looked-up']) {
  const file = read(name);
  let count = 0;
  for (const store of file.stores) {
    const own = named.get(store.cid) ?? store.neighborhood, best = own && !BROAD.test(own) ? own : map[store.cid] ?? own;
    if (best) { store.neighborhood = best; count++; }
  }
  writeFileSync(`${ROOT}/${name}.json`, JSON.stringify(file));
  console.log(`${name}: ${count} of ${file.stores.length} have a neighborhood.`);
}
