/**
 * Builds the store database from pulled listings:
 *   npx tsx scripts/build-store-database.ts --in us,us-goodwill
 * Reads .cache/dataforseo/<name>.json, writes stores.json, unclear.json and decisions.json to
 * .cache/dataforseo/database/. All of it stays out of git. Nothing on the site changes, unless
 * --write-closures is given: that rewrites data/store-closures.json, which takes our closed
 * stores out of search. Use it only with complete pulls.
 */
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import type {ListedStore} from '../lib/enriched-store';
import {buildDatabase, type CurrentStore} from '../lib/listing-database';

const root = '.cache/dataforseo';
const arg = (key: string) => { const i = process.argv.indexOf(`--${key}`); return i < 0 ? undefined : process.argv[i + 1]; };
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

const listings = new Map<string, ListedStore>();
for (const name of (arg('in') ?? 'us').split(',')) {
  const pull = read(join(root, `${name}.json`)) as {done: boolean; total: number; stores: ListedStore[]};
  if (!pull.done) console.warn(`${name} is not complete: ${pull.stores.length} of ${pull.total}. Absent stores mean nothing yet.`);
  for (const store of pull.stores) if (store.name) listings.set(store.cid, store);
}
const ids = new Map((read('data/google-place-ids.json').records as {storeId: string; placeId: string}[]).map(record => [record.storeId, record.placeId]));
const current: CurrentStore[] = (read('data/stores-us.json').stores as CurrentStore[]).map(({id, name, location, street, locality}) => ({id, name, location, street, locality, placeId: ids.get(id)}));

const lookUps = join(root, 'look-ups.json');
const answers = existsSync(lookUps) ? Object.values(read(lookUps).tasks as Record<string, {storeId: string; listing?: ListedStore}>).flatMap(({storeId, listing}) => listing ? [[storeId, listing] as const] : []) : [];
const {stores, decisions, unclear} = buildDatabase([...listings.values()], current, new Map(answers));
const out = join(root, 'database');
mkdirSync(out, {recursive: true});
for (const [name, value] of Object.entries({stores, unclear, decisions})) writeFileSync(join(out, `${name}.json`), JSON.stringify(value));
if (process.argv.includes('--write-closures')) {
  const records = decisions.flatMap(({id, outcome, cid}) => {
    const closure = outcome === 'remove-closed' ? 'permanent' : outcome === 'hold-temporarily-closed' ? 'temporary' : null;
    return closure ? [{storeId: id, closure, checkedAt: listings.get(cid!)!.sourceUpdatedAt!.slice(0, 10)}] : [];
  }).sort((a, b) => a.storeId.localeCompare(b.storeId));
  writeFileSync('data/store-closures.json', `${JSON.stringify({records}, null, 1)}\n`);
  console.log(`${records.length} closures written.`);
}
const tally = (values: string[]) => Object.fromEntries([...new Set(values)].map(value => [value, values.filter(other => other === value).length]));
console.log({listings: listings.size, stores: stores.length, local: stores.filter(store => store.local).length, new: stores.filter(store => store.isNew).length, unclear: unclear.length, ours: tally(decisions.map(decision => decision.outcome)), matchedBy: tally(decisions.flatMap(decision => decision.how ?? []))});
