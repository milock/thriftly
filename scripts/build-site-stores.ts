/**
 * Writes the stores the site shows to data/site, before each build ("prebuild" in package.json).
 * On Vercel it first gets the listings, summaries and photo list from private storage, and a
 * failure stops the build, so the site can never fall back to an older or smaller list. Elsewhere it
 * uses .cache/dataforseo when that is there, and otherwise leaves the build to lib/sample-stores.ts.
 * Prints counts only: build logs and the repository are no place for the listings.
 */
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {Enrichment, ListedStore} from '../lib/enriched-store';
import {buildDatabase, mergeDuplicates, shopVerdict, standing, type CurrentStore} from '../lib/listing-database';
import {detailFile, makeSiteStores, type StoreDetails} from '../lib/site-stores';
import {allCandidateStores, sourceStores} from '../lib/source-stores';

const ROOT = '.cache/dataforseo', OUT = 'data/site';
/** Fewer than this means something went wrong upstream. */
const LEAST_STORES = 20_000;
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const optional = (name: string) => existsSync(join(ROOT, name)) ? read(join(ROOT, name)) : null;

if (process.env.THRIFTLY_SAMPLE === '1' && process.env.VERCEL) throw new Error('Sample stores must never be published.');
rmSync(OUT, {recursive: true, force: true});
if (process.env.VERCEL) execFileSync(process.execPath, ['scripts/listing-storage.mjs', 'pull'], {stdio: 'inherit'});
if (process.env.THRIFTLY_SAMPLE === '1' || !existsSync(join(ROOT, 'us.json'))) {
  console.log('No listings here: this build shows the committed stores.');
  process.exit(0);
}

const listings = new Map<string, ListedStore>();
for (const name of ['us', 'us-goodwill', 'looked-up']) for (const store of read(join(ROOT, `${name}.json`)).stores as ListedStore[]) if (store.name) listings.set(store.cid, store);
const ids = new Map((read('data/google-place-ids.json').records as {storeId: string; placeId: string}[]).map(record => [record.storeId, record.placeId]));
const current: CurrentStore[] = allCandidateStores().map(({id, name, location, street, locality}) => ({id, name, location, street, locality, placeId: ids.get(id)}));
const answers = Object.values((optional('look-ups.json')?.tasks ?? {}) as Record<string, {storeId: string; listing?: ListedStore}>).flatMap(({storeId, listing}) => listing ? [[storeId, listing] as const] : []);
const summaries = new Map(Object.entries((optional('summaries.json')?.stores ?? {}) as Record<string, {text: Enrichment}>).map(([cid, {text}]) => [cid, text]));
const {site, details} = makeSiteStores({listings, database: buildDatabase([...listings.values()], current, new Map(answers)), source: sourceStores(), summaries, photos: new Set(optional('photos.json') ?? [])});
if (site.open.length < LEAST_STORES) throw new Error(`Only ${site.open.length} stores. Expected at least ${LEAST_STORES}.`);

mkdirSync(join(OUT, 'details'), {recursive: true});
writeFileSync(join(OUT, 'stores.json'), JSON.stringify(site));
const files: Record<string, StoreDetails> = {};
for (const [id, detail] of Object.entries(details)) (files[detailFile(id)] ??= {})[id] = detail;
// Every file exists, so a missing one is an error and never an empty page.
for (let n = 0; n < 256; n++) { const name = n.toString(16).padStart(2, '0'); writeFileSync(join(OUT, 'details', `${name}.json`), JSON.stringify(files[name] ?? {})); }
console.log({open: site.open.length, closed: site.closed.length, unlisted: site.unlisted.length, moved: Object.keys(site.moved).length, local: site.open.filter(store => store.local).length, photos: site.open.filter(store => store.photo).length, summaries: site.open.filter(store => details[store.id].text).length, scored: site.open.filter(store => store.score.total !== null).length});

// Temporary count: why pulled listings have no page. Counts and category names only.
{
  const all = [...listings.values()], shown = new Set(site.open.map(store => store.cid));
  const tally = (list: ListedStore[], key: (listing: ListedStore) => string, most = 25) => {
    const counts = new Map<string, number>();
    for (const listing of list) counts.set(key(listing), (counts.get(key(listing)) ?? 0) + 1);
    return JSON.stringify(Object.fromEntries([...counts].sort((a, b) => b[1] - a[1]).slice(0, most)));
  };
  const show = (name: string, value: unknown) => console.log(`FUNNEL ${name}: ${value}`);
  const street = (l: ListedStore) => !!l.street && /\d/.test(l.street);
  const taken = new Set([...site.open, ...site.closed].map(store => store.cid));
  show('listings', all.length);
  show('standing by verdict', tally(all, l => `${standing(l)} / ${shopVerdict(l)}`));
  const working = all.filter(l => standing(l) === 'open');
  const shops = working.filter(l => shopVerdict(l) === 'shop');
  show('open shops before and after merging duplicates', `${shops.length} ${mergeDuplicates(shops).length}`);
  show('open, not shown, verdict', tally(working.filter(l => !shown.has(l.cid)), shopVerdict));
  const unproven = all.filter(l => standing(l) === 'unproven' && shopVerdict(l) === 'shop' && !taken.has(l.cid));
  show('unproven shops', unproven.length);
  show('unproven shops: why', tally(unproven, l => `${street(l) ? 'address' : l.street ? 'street without number' : 'no street'}, ${l.openingHours ? 'hours' : 'no hours'}, ${(l.reviewCount ?? 0) >= 5 ? '5+ ratings' : (l.reviewCount ?? 0) > 0 ? '1-4 ratings' : 'no ratings'}`));
  show('unproven shops with address: contact', tally(unproven.filter(street), l => `${l.phone ? 'phone' : 'no phone'}, ${l.website ? 'website' : 'no website'}`));
  show('unproven shops: status', tally(unproven, l => l.status ?? 'none'));
  const open = (verdict: string) => working.filter(l => !taken.has(l.cid) && shopVerdict(l) === verdict);
  show('unclear by category', tally(open('unclear'), l => l.category ?? 'none', 30));
  show('unclear with 20+ ratings', open('unclear').filter(l => (l.reviewCount ?? 0) >= 20).length);
  show('not a shop by category', tally(open('not-a-shop'), l => l.category ?? 'none', 40));
  const resaleNames = open('not-a-shop').filter(l => /thrift|consign|resale|second ?hand|goodwill|salvation army|savers|vintage/i.test(l.name));
  show('not a shop with a resale name', `${resaleNames.length} ${tally(resaleNames, l => l.category ?? 'none', 25)}`);
  show('open listings without a page', all.length - shown.size);
}
