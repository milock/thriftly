/**
 * Finds the star rating and number of reviews each store has on Yelp, the most visible stores
 * first. It reads them from a web search for the store ($0.0012, queued), because Yelp's own data
 * may not be kept. A result counts only when its address or phone number is the store's.
 * Safe to stop and run again.
 *   DATAFORSEO_LOGIN=… DATAFORSEO_PASSWORD=… node scripts/fetch-yelp.mjs --max-usd 5
 * Needs data/site (scripts/build-site-stores.ts). Writes .cache/dataforseo/yelp.json.
 * Afterwards: node scripts/listing-storage.mjs push-listings
 */
import {existsSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {byVisibility} from './fetch-photos.mjs';

const API = 'https://api.dataforseo.com/v3/serp/google/organic', PRICE = 0.0012;
const ROOT = '.cache/dataforseo', FILE = `${ROOT}/yelp-searches.json`, FOUND = `${ROOT}/yelp.json`;
const WAITING = [40601, 40602];
/** Fewer Google ratings than this and a store is hardly ever on Yelp. */
const LEAST_RATINGS = 10;

const plain = text => (text ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const COMMON = new Set('the a an and of in at on for to s st thrift thrifts store stores shop shops donation donations center centre resale consignment consignments second hand secondhand used clothing clothes vintage boutique antique antiques market retail outlet inc llc co'.split(' '));
const DIRECTIONS = new Set('n s e w ne nw se sw north south east west'.split(' '));
/** Lists of shops, not the page of one shop. Their rating is for all shops together. */
const LIST = /^(the )?(top|best)\b|\bbest (10|\d+)\b| near |\bnear me\b|, [A-Z]{2} \d{5}$/i, LISTED = /\(\d[\d,]* reviews?\)|\bnear me\b/i;

/** What Yelp calls a place at the same address that is not the shop. */
const NOT_A_SHOP = /^\W*(donation center|counseling|medical|health|doctors|religious|churches|restaurants|self storage|real estate|apartments)\b/i;

/** The words of a name that tell this shop from others. If every word is common, all of them. */
function telling(name) {
  const words = plain(name).split(' ').filter(Boolean), rare = words.filter(word => !COMMON.has(word));
  return rare.length ? rare : words;
}

/** What Yelp says about this store, or null when no result is surely this store. */
export function yelpRating(store, results) {
  const [number, ...rest] = plain(store.street).split(' '), road = rest.find(word => !DIRECTIONS.has(word));
  const phone = (store.phone ?? '').replace(/\D/g, '').slice(-10), name = telling(store.name);
  const hasAddress = text => /^\d/.test(number ?? '') && !!road && new RegExp(` ${number} (\\w+ ){0,2}?${road} `).test(` ${plain(text)} `);
  const hasPhone = text => phone.length === 10 && text.replace(/\D+/g, ' ').replace(/ /g, '').includes(phone);
  const inTown = text => ` ${plain(text)} `.includes(` ${plain(store.locality)} `) || !!store.zip && ` ${plain(text)} `.includes(` ${store.zip.slice(0, 5)} `);
  // The next tenant can have the same address, so the name has to fit as well.
  const named = text => name.some(word => ` ${plain(text)} `.includes(` ${word} `) || word.length > 3 && plain(text).replace(/ /g, '').includes(word));
  // One shop's part of a list. It ends at the next shop, at a gap in the quote, or after a phone number.
  const entry = text => /^.*?\(\d{3}\) \d{3}-\d{4}|^.*/.exec(text.split(/\(\d[\d,]* reviews?\s*\)|…|\.\.\./)[0].slice(0, 160).replace(/\s+/g, ' '))[0];
  const quoted = [], pages = [];
  // Far more reviews than on Google means a list, or another place.
  const add = (found, rating, count) => { if (rating >= 1 && rating <= 5 && count >= 1 && count <= Math.max(100, 3 * (store.reviewCount ?? 0))) found.push({rating, count}); };
  for (const item of results) {
    if (item.type !== 'organic' || !/yelp\./i.test(`${item.breadcrumb ?? ''} ${item.domain ?? ''}`)) continue;
    const title = item.title ?? '', words = item.description ?? '';
    // Lists print "Name 4.1 (55 reviews) … 4927 Newport Ave, San Diego".
    for (const match of words.matchAll(/(\d\.\d) \((\d[\d,]*) reviews?\)/g)) {
      const before = words.slice(Math.max(0, match.index - 60), match.index), after = entry(words.slice(match.index + match[0].length));
      if (named(before) && !NOT_A_SHOP.test(after) && (hasPhone(after) || hasAddress(after) && inTown(`${after} ${title}`))) add(quoted, Number(match[1]), Number(match[2].replace(/,/g, '')));
    }
    // Only addresses with /biz/ belong to one shop. The others are lists, whatever their title says.
    if (!/›\s*biz\s*›/i.test(item.breadcrumb ?? '') || LIST.test(title) || LISTED.test(words) || /\bclosed\b/i.test(title) || !named(title)) continue;
    const all = `${title} ${words}`, heading = plain(title.split(/ - | \| | Photos$/)[0]);
    // For a local shop with a name of its own, the town is enough.
    const own = store.local && name.length >= 2 && !name.every(word => plain(store.locality).includes(word)) && heading === plain(store.name);
    if (hasPhone(all) || hasAddress(all) && inTown(all) || own && inTown(`${all} ${item.breadcrumb}`)) add(pages, item.rating?.value, item.rating?.votes_count);
  }
  // Results can be weeks apart, so the value that comes up most is the one.
  const usual = found => {
    const times = ({rating, count}) => found.filter(other => other.rating === rating && other.count === count).length;
    return [...found].sort((a, b) => times(b) - times(a) || b.count - a.count)[0];
  };
  return usual(pages) ?? usual(quoted) ?? null;
}

const wait = ms => new Promise(done => setTimeout(done, ms));
async function atOnce(count, list, work) {
  let next = 0;
  await Promise.all(Array.from({length: count}, async () => { while (next < list.length) await work(list[next++]); }));
}

async function main() {
  const {DATAFORSEO_LOGIN: login, DATAFORSEO_PASSWORD: password} = process.env;
  const maxUsd = Number(process.argv[process.argv.indexOf('--max-usd') + 1]);
  if (!login || !password || !(maxUsd >= 0)) throw new Error('Needs --max-usd and the DataForSEO login.');
  const headers = {Authorization: `Basic ${Buffer.from(`${login}:${password}`).toString('base64')}`, 'Content-Type': 'application/json'};
  const call = async (path, body) => (await fetch(`${API}/${path}`, {method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000)})).json();
  const state = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {spentUsd: 0, tasks: {}};
  const write = (path, value) => { writeFileSync(`${path}.tmp`, JSON.stringify(value)); renameSync(`${path}.tmp`, path); };
  const open = JSON.parse(readFileSync('data/site/stores.json', 'utf8')).open, stores = new Map(open.map(store => [store.cid, store]));
  const save = () => {
    write(FILE, state);
    write(FOUND, Object.fromEntries(Object.values(state.tasks).sort((a, b) => Number(!!a.full) - Number(!!b.full)).flatMap(({cid, results, at}) => {
      const found = results && stores.has(cid) ? yelpRating(stores.get(cid), results) : null;
      return found ? [[cid, {...found, checkedAt: at}]] : [];
    })));
  };

  // The first 15,000 searches were made without that setting. Stores they missed are searched again.
  const first = existsSync(FOUND) ? JSON.parse(readFileSync(FOUND, 'utf8')) : {};
  const asked = new Set([...Object.values(state.tasks).filter(task => task.full).map(task => task.cid), ...Object.keys(first)]);
  const wanted = byVisibility(open, {all: true}).filter(({cid, street, reviewCount}) => street && (reviewCount ?? 0) >= LEAST_RATINGS && !asked.has(cid));
  const affordable = Math.max(0, Math.min(wanted.length, Math.floor((maxUsd - state.spentUsd) / PRICE + 1e-9)));
  console.log(`${wanted.length} stores to search for, asking for ${affordable}.`);
  const batches = Array.from({length: Math.ceil(affordable / 100)}, (_, i) => wanted.slice(i * 100, Math.min((i + 1) * 100, affordable)));
  await atOnce(3, batches, async batch => {
    // Google answers some automated searches with junk. Leave resolve_poisoned_results on (the
    // default): half price without it, but it finds a third as many stores.
    const data = await call('task_post', batch.map(store => ({
      keyword: [store.name, store.street, store.locality, store.region, 'yelp'].filter(Boolean).join(' ').replace(/[%+]/g, ' ').replace(/\b[a-z]+:/gi, ' '),
      location_code: 2840, language_code: 'en', depth: 10, tag: store.cid,
    })));
    for (const task of data.tasks ?? []) if (task.status_code === 20100) state.tasks[task.id] = {cid: task.data.tag, full: true};
    state.spentUsd += data.cost ?? 0;
    write(FILE, state);
    if (!(data.cost > 0)) console.log(data.tasks?.[0]?.status_message ?? data.status_message);
  });

  const stop = Date.now() + 60 * 60_000;
  for (;;) {
    await atOnce(16, Object.entries(state.tasks).filter(([, task]) => !task.results), async ([id, task]) => {
      try {
        const reply = (await call(`task_get/advanced/${id}`)).tasks?.[0];
        if (!reply || WAITING.includes(reply.status_code)) return;
        task.at = new Date().toISOString().slice(0, 10);
        task.results = (reply.result?.[0]?.items ?? []).filter(({type, breadcrumb, domain}) => type === 'organic' && /yelp\./i.test(`${breadcrumb} ${domain}`))
          .map(({type, title, description, breadcrumb, rating}) => ({type, title, description, breadcrumb, rating}));
      } catch { /* Tried again on the next round. */ }
    });
    save();
    const tasks = Object.values(state.tasks), left = tasks.filter(task => !task.results).length;
    console.log(new Date().toISOString().slice(11, 19), `$${state.spentUsd.toFixed(3)}`, {searched: tasks.length - left, left, found: Object.keys(JSON.parse(readFileSync(FOUND, 'utf8'))).length});
    if (!left || Date.now() > stop) break;
    await wait(20_000);
  }
}
if (process.argv[1]?.endsWith('fetch-yelp.mjs')) await main();
