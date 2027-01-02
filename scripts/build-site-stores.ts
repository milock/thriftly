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
import {areaOf} from '../lib/area';
import type {Enrichment, ListedStore} from '../lib/enriched-store';
import {buildDatabase, type CurrentStore} from '../lib/listing-database';
import {photoWordsProblems} from '../lib/photo-words';
import {detailFile, makeSiteStores, type StoreDetails} from '../lib/site-stores';
import {isThrift} from '../lib/store-kind';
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
const written = optional('summaries.json');
const photoWords = new Map(Object.entries((written?.photos ?? {}) as Record<string, {text: string | null}>).flatMap(([cid, {text}]) => text && !photoWordsProblems(text).length ? [[cid, text] as const] : []));
const summaries = new Map(Object.entries((written?.stores ?? {}) as Record<string, {text: Enrichment}>).map(([cid, {text}]) => [cid, text]));
const {site, details} = makeSiteStores({listings, database: buildDatabase([...listings.values()], current, new Map(answers)), source: sourceStores(), summaries, photos: new Set(optional('photos.json') ?? []), photoWords, yelp: new Map(Object.entries(optional('yelp.json') ?? {})), areaOf: areaOf()});
if (site.open.length < LEAST_STORES) throw new Error(`Only ${site.open.length} stores. Expected at least ${LEAST_STORES}.`);

mkdirSync(join(OUT, 'details'), {recursive: true});
writeFileSync(join(OUT, 'stores.json'), JSON.stringify(site));
const files: Record<string, StoreDetails> = {};
for (const [id, detail] of Object.entries(details)) (files[detailFile(id)] ??= {})[id] = detail;
// Every file exists, so a missing one is an error and never an empty page.
for (let n = 0; n < 256; n++) { const name = n.toString(16).padStart(2, '0'); writeFileSync(join(OUT, 'details', `${name}.json`), JSON.stringify(files[name] ?? {})); }
console.log({open: site.open.length, antiques: site.open.filter(store => !isThrift(store)).length, closed: site.closed.length, unlisted: site.unlisted.length, moved: Object.keys(site.moved).length, local: site.open.filter(store => store.local).length, photos: site.open.filter(store => store.photo).length, yelp: site.open.filter(store => details[store.id].ratedOn).length, photoWords: site.open.filter(store => details[store.id].photoWords).length, summaries: site.open.filter(store => details[store.id].text).length, scored: site.open.filter(store => store.score.total !== null).length});
