/**
 * Gets photos for stores that have none, the most visible stores first. Google's photo links
 * stop working after four weeks, so each store is looked up again ($0.0015, queued) and its
 * photo is saved at once in the two sizes the site uses. Safe to stop and run again.
 *   DATAFORSEO_LOGIN=… DATAFORSEO_PASSWORD=… node scripts/fetch-photos.mjs <folder> --max-usd 5
 * Stores whose listing had no photo of its own last time are left out; --all asks about them too.
 * Needs data/site (scripts/build-site-stores.ts).
 * Afterwards: node scripts/upload-photos.mjs <folder>/large <folder>/small
 */
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import sharp from 'sharp';
import {toStore} from './fetch-dataforseo-stores.mjs';

const API = 'https://api.dataforseo.com/v3/business_data/google/my_business_info', PRICE = 0.0015;
const ROOT = '.cache/dataforseo', FILE = `${ROOT}/photo-look-ups.json`;
/** Still in the queue, or being worked on. */
const WAITING = [40601, 40602];
const OWN_PHOTO = /^https:\/\/[a-z0-9]+\.googleusercontent\.com\//;

/**
 * Stores without a photo (or all stores), in the order that people are likely to come across them.
 * @template T
 * @param {T[]} stores
 * @param {{all?: boolean}} [options]
 * @returns {T[]}
 */
export function byVisibility(stores, {all = false} = {}) {
  const places = new Map(), rank = new Map();
  const scored = [...stores].sort((a, b) => (b.score.total ?? 0) - (a.score.total ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
  for (const [country, store] of scored.entries()) {
    const town = `${store.locality}|${store.region}`, state = store.region;
    for (const key of [town, state]) {
      if (!places.has(key)) places.set(key, []);
      places.get(key).push(store);
    }
    rank.set(store, {town, country, state: places.get(state).length, inTown: places.get(town).length});
  }
  const worth = store => {
    const {town, country, state, inTown} = rank.get(store);
    // The pages that rank stores, then the best of the biggest cities and the stores people look up by name.
    return (country < 200 ? 100 : 0) + (state <= 50 ? 50 : 0) + Math.log2(1 + places.get(town).length / inTown) + Math.log2(1 + (store.reviewCount ?? 0)) / 2;
  };
  return stores.filter(store => store.cid && (all || !store.photo)).map(store => [worth(store), store]).sort((a, b) => b[0] - a[0]).map(([, store]) => store);
}

const wait = ms => new Promise(done => setTimeout(done, ms));
async function atOnce(count, list, work) {
  let next = 0;
  await Promise.all(Array.from({length: count}, async () => { while (next < list.length) await work(list[next++]); }));
}

async function main() {
  const {DATAFORSEO_LOGIN: login, DATAFORSEO_PASSWORD: password} = process.env, folder = process.argv[2];
  const maxUsd = Number(process.argv[process.argv.indexOf('--max-usd') + 1]);
  if (!login || !password || !folder || !(maxUsd >= 0)) throw new Error('Needs a folder, --max-usd and the DataForSEO login.');
  for (const size of ['large', 'small']) mkdirSync(join(folder, size), {recursive: true});
  const headers = {Authorization: `Basic ${Buffer.from(`${login}:${password}`).toString('base64')}`, 'Content-Type': 'application/json'};
  const call = async (path, body) => (await fetch(`${API}/${path}`, {method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000)})).json();
  const state = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {spentUsd: 0, tasks: {}, stores: {}};
  const save = () => { writeFileSync(`${FILE}.tmp`, JSON.stringify(state)); renameSync(`${FILE}.tmp`, FILE); };

  // maxUsd counts everything this file has spent, so running the command again cannot spend it twice.
  const have = new Set(JSON.parse(readFileSync(`${ROOT}/photos.json`, 'utf8'))), asked = new Set(Object.values(state.tasks).map(task => task.cid));
  const listed = new Set(['us', 'us-goodwill'].flatMap(name => JSON.parse(readFileSync(`${ROOT}/${name}.json`, 'utf8')).stores).filter(({image}) => OWN_PHOTO.test(image ?? '')).map(({cid}) => cid));
  const wanted = byVisibility(JSON.parse(readFileSync('data/site/stores.json', 'utf8')).open)
    .filter(({cid}) => !have.has(cid) && !asked.has(cid) && (listed.has(cid) || process.argv.includes('--all')));
  const affordable = Math.max(0, Math.min(wanted.length, Math.floor((maxUsd - state.spentUsd) / PRICE + 1e-9)));
  console.log(`${wanted.length} stores to ask about, asking for ${affordable}.`);
  for (let i = 0; i < affordable; i += 100) {
    const batch = wanted.slice(i, Math.min(i + 100, affordable));
    const data = await call('task_post', batch.map(({cid}) => ({keyword: `cid:${cid}`, location_code: 2840, language_code: 'en', tag: cid})));
    const taken = (data.tasks ?? []).filter(task => task.status_code === 20100);
    for (const task of taken) state.tasks[task.id] = {cid: task.data.tag};
    state.spentUsd += data.cost ?? 0;
    save();
    if (!taken.length) { console.log(data.tasks?.[0]?.status_message ?? data.status_message); break; }
    await wait(1000);
  }

  let resume = 0;
  const savePhoto = async (cid, image) => {
    if (!OWN_PHOTO.test(image ?? '')) return image ? 'street view only' : 'no photo';
    await wait(Math.max(0, resume - Date.now()));
    const reply = await fetch(`${image.replace(/=[^=/]*$/, '')}=w1080-h675-p-k-no-rw-l75`, {signal: AbortSignal.timeout(20_000)});
    // Too many at once: everybody waits, and this one is tried again on the next round.
    if (reply.status === 429) { resume = Date.now() + 15_000; return undefined; }
    if (!reply.ok) return `refused ${reply.status}`;
    const large = Buffer.from(await reply.arrayBuffer()), picture = sharp(large), {format, width, height} = await picture.metadata();
    if (format !== 'webp') return 'not webp';
    if (width < 300) return 'too small';
    const across = Math.min(width, Math.floor(height * 4 / 3));
    const small = await picture.extract({left: Math.floor((width - across) / 2), top: 0, width: across, height}).resize(384, 288, {fit: 'fill'}).webp({quality: 68}).toBuffer();
    writeFileSync(join(folder, 'small', `${cid}.webp`), small);
    writeFileSync(join(folder, 'large', `${cid}.webp`), large);
    return 'saved';
  };

  const stop = Date.now() + 50 * 60_000;
  for (;;) {
    await atOnce(16, Object.entries(state.tasks).filter(([, task]) => !task.result), async ([id, task]) => {
      try {
        const reply = (await call(`task_get/${id}`)).tasks?.[0];
        if (!reply || WAITING.includes(reply.status_code)) return;
        const item = reply.result?.[0]?.items?.[0];
        // Everything that was paid for is kept: it has today's hours and ratings too.
        if (item) state.stores[task.cid] = toStore(item);
        task.result = item ? await savePhoto(task.cid, item.main_image) : `not found ${reply.status_code}`;
      } catch { /* Tried again on the next round. */ }
    });
    save();
    const counts = {};
    for (const {result = 'waiting'} of Object.values(state.tasks)) counts[result] = (counts[result] ?? 0) + 1;
    console.log(new Date().toISOString().slice(11, 19), `$${state.spentUsd.toFixed(3)}`, counts);
    if (!counts.waiting || Date.now() > stop) break;
    await wait(20_000);
  }
}
if (process.argv[1]?.endsWith('fetch-photos.mjs')) await main();
