/**
 * Looks up, one by one, our stores that the bulk listings do not contain, before anything is
 * removed. Uses the queued price ($0.0015 a store). Safe to stop and run again.
 *   DATAFORSEO_LOGIN=… DATAFORSEO_PASSWORD=… node scripts/look-up-stores.mjs --max-usd 2
 * Reads .cache/dataforseo/database/decisions.json, writes .cache/dataforseo/look-ups.json, and
 * writes what it found as a pull named "looked-up" for scripts/build-store-database.ts.
 */
import {existsSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {toStore} from './fetch-dataforseo-stores.mjs';

const API = 'https://api.dataforseo.com/v3/business_data/google/my_business_info';
const PRICE = 0.0015;
const ROOT = '.cache/dataforseo';
const FILE = `${ROOT}/look-ups.json`;
/** Still in the queue, or being worked on. */
const WAITING = [40601, 40602];

const {DATAFORSEO_LOGIN: login, DATAFORSEO_PASSWORD: password} = process.env;
const maxUsd = Number(process.argv[process.argv.indexOf('--max-usd') + 1]);
if (!login || !password) throw new Error('Set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD.');
if (!(maxUsd > 0)) throw new Error('--max-usd is required.');

const headers = {Authorization: `Basic ${Buffer.from(`${login}:${password}`).toString('base64')}`, 'Content-Type': 'application/json'};
const wait = ms => new Promise(done => setTimeout(done, ms));
const read = path => JSON.parse(readFileSync(path, 'utf8'));
const call = async (path, body) => {
  const response = await fetch(`${API}/${path}`, {method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000)});
  return response.json();
};

const state = existsSync(FILE) ? read(FILE) : {spentUsd: 0, tasks: {}};
const save = () => { writeFileSync(`${FILE}.tmp`, JSON.stringify(state)); renameSync(`${FILE}.tmp`, FILE); };
const ours = new Map(read('data/stores-us.json').stores.map(store => [store.id, store]));
const known = new Set(Object.values(state.tasks).map(task => task.storeId));
const wanted = read(`${ROOT}/database/decisions.json`).filter(decision => decision.outcome === 'look-up' && !known.has(decision.id));
const affordable = Math.min(wanted.length, Math.floor(maxUsd / PRICE));
console.log(`${wanted.length} to look up, asking for ${affordable}.`);

for (let i = 0; i < affordable; i += 100) {
  const batch = wanted.slice(i, Math.min(i + 100, affordable)).map(({id}) => ours.get(id));
  // The address goes in, because "Goodwill" alone finds any Goodwill.
  const data = await call('task_post', batch.map(store => ({
    keyword: `${store.name.split(' - ')[0]} ${store.street} ${store.locality} ${store.region}`.slice(0, 700),
    location_code: 2840, language_code: 'en', tag: store.id,
  })));
  const taken = (data.tasks ?? []).filter(task => task.status_code === 20100);
  for (const task of taken) state.tasks[task.id] = {storeId: task.data.tag};
  state.spentUsd += data.cost ?? 0;
  save();
  const refusal = data.tasks?.find(task => task.status_code !== 20100);
  console.log(`Queued ${taken.length} of ${batch.length}, $${state.spentUsd.toFixed(3)}. ${refusal?.status_message ?? ''}`);
  if (!taken.length) break;
  await wait(5000);
}

const collect = async ([id, task]) => {
  const result = (await call(`task_get/${id}`).catch(() => null))?.tasks?.[0];
  if (!result || WAITING.includes(result.status_code)) return;
  task.done = true;
  const item = result.result?.[0]?.items?.[0];
  if (item) task.listing = toStore({...item, last_updated_time: result.result[0].datetime});
  else task.note = result.status_message;
};
for (let round = 0; round < 80; round++) {
  const open = Object.entries(state.tasks).filter(([, task]) => !task.done);
  if (!open.length) break;
  for (let i = 0; i < open.length; i += 10) await Promise.all(open.slice(i, i + 10).map(collect));
  save();
  const left = open.filter(([, task]) => !task.done).length;
  console.log(`${left} still waiting.`);
  if (left) await wait(20_000);
}
const found = Object.values(state.tasks).flatMap(task => task.listing ?? []);
writeFileSync(`${ROOT}/looked-up.json`, JSON.stringify({done: true, total: found.length, stores: found}));
console.log(`${found.length} listings found for ${Object.keys(state.tasks).length} stores, $${state.spentUsd.toFixed(3)}.`);
