/**
 * Pull thrift, consignment and used clothing listings from DataForSEO's Business Listings
 * database. Every page is saved as it arrives, so a stopped run resumes without paying twice.
 *
 *   DATAFORSEO_LOGIN=… DATAFORSEO_PASSWORD=… node scripts/fetch-dataforseo-stores.mjs \
 *     --out .cache/dataforseo --name san-diego --near 32.7157,-117.1611,60 --max-usd 0.40
 *
 * Leave out --near for the whole country. --title Goodwill searches names in every category
 * instead, and --since 2026-12-31 asks only for listings the source has read again since then.
 * --neighborhoods asks only for listings that name one, about a third of them.
 * --max-usd is required and is checked before each call.
 * Docs: https://docs.dataforseo.com/v3/business_data/business_listings/search/live/
 */
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const ENDPOINT = 'https://api.dataforseo.com/v3/business_data/business_listings/search/live';
export const CATEGORIES = ['thrift_store', 'consignment_shop', 'used_clothing_store', 'vintage_clothing_store', 'second_hand_shop'];
export const PRICE = {request: 0.012, row: 0.00036};
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const CODES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

/** The most rows one call can return without passing the cap. 0 means stop. */
export function affordableRows(remainingUsd, max = 1000) {
  return Math.max(0, Math.min(max, Math.floor((remainingUsd - PRICE.request) / PRICE.row + 1e-9)));
}

const clock = time => `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;

/** Google's timetable as OSM opening_hours, the format lib/hours.ts reads. */
export function openingHours(timetable) {
  if (!timetable) return undefined;
  const days = DAYS.map(day => (timetable[day] ?? []).filter(span => span.open && span.close).map(span => {
    const open = clock(span.open), close = clock(span.close);
    return open === close || (open === '00:00' && close === '23:59') ? '00:00-24:00' : `${open}-${close === '00:00' ? '24:00' : close}`;
  }).join(','));
  if (!days.some(Boolean)) return undefined;
  const groups = [];
  days.forEach((hours, i) => {
    const last = groups.at(-1);
    if (last && last.hours === hours) last.to = i; else groups.push({from: i, to: i, hours});
  });
  return groups.map(g => `${CODES[g.from]}${g.to > g.from ? `-${CODES[g.to]}` : ''} ${g.hours || 'off'}`).join('; ');
}

export function toStore(item) {
  const hours = item.work_time?.work_hours;
  return {
    placeId: item.place_id, cid: item.cid, name: item.title,
    category: item.category, categoryIds: item.category_ids ?? [],
    street: item.address_info?.address ?? undefined, neighborhood: item.address_info?.borough ?? undefined, city: item.address_info?.city ?? undefined,
    region: item.address_info?.region ?? undefined, zip: item.address_info?.zip ?? undefined,
    address: item.address ?? undefined, location: {lat: item.latitude, lon: item.longitude},
    phone: item.phone ?? undefined, website: item.url ?? undefined,
    openingHours: openingHours(hours?.timetable), status: hours?.current_status ?? undefined,
    rating: item.rating?.value ?? undefined, reviewCount: item.rating?.votes_count ?? undefined,
    ratingDistribution: item.rating_distribution ?? undefined, reviewTopics: item.place_topics ?? undefined,
    description: item.description ?? undefined, additionalCategories: item.additional_categories ?? undefined,
    image: item.main_image ?? undefined, logo: item.logo ?? undefined, photoCount: item.total_photos ?? undefined,
    attributes: item.attributes?.available_attributes ?? undefined, notOffered: item.attributes?.unavailable_attributes ?? undefined,
    popularTimes: item.popular_times?.popular_times_by_days ?? item.popular_times ?? undefined, priceLevel: item.price_level ?? undefined,
    links: item.local_business_links ?? undefined, contacts: item.contact_info ?? undefined, services: item.services ?? undefined,
    related: item.people_also_search?.map(({cid, title}) => ({cid, name: title})),
    claimed: item.is_claimed ?? undefined, sourceUpdatedAt: item.last_updated_time, firstSeenAt: item.first_seen,
  };
}

function save(path, value) { writeFileSync(`${path}.tmp`, JSON.stringify(value)); renameSync(`${path}.tmp`, path); }

/** @param {{out: string, name: string, near?: string, title?: string, since?: string, neighborhoods?: boolean, maxUsd: number, auth: string, fetcher?: Function, pause?: number}} options */
export async function run({out, name, near, title, since, neighborhoods, maxUsd, auth, fetcher = fetch, pause = 20_000}) {
  mkdirSync(out, {recursive: true});
  const path = join(out, `${name}.json`);
  const rules = [['address_info.country_code', '=', 'US'], ...(title ? [['title', 'like', `%${title}%`]] : []), ...(since ? [['last_updated_time', '>', `${since} 00:00:00 +00:00`]] : []), ...(neighborhoods ? [['address_info.borough', '<>', null]] : [])];
  const filters = rules.length === 1 ? rules[0] : rules.flatMap((rule, i) => i ? ['and', rule] : [rule]);
  const query = {...(title ? {} : {categories: CATEGORIES}), filters, ...(near ? {location_coordinate: near} : {})};
  const state = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {query, spentUsd: 0, total: null, offsetToken: null, limit: null, done: false, stores: []};
  if (JSON.stringify(state.query) !== JSON.stringify(query)) throw new Error(`${path} holds a different search. Use another --name.`);
  const seen = new Set(state.stores.map(store => store.placeId ?? store.cid));
  let spent = 0, refusals = 0;
  while (!state.done) {
    // The token needs identical parameters on every page, so the page size is fixed by the first call.
    const affordable = affordableRows(maxUsd - spent);
    const limit = state.limit ?? affordable;
    if (!limit || limit > affordable) break;
    const body = {...query, limit, ...(state.offsetToken ? {offset_token: state.offsetToken} : {})};
    const response = await fetcher(ENDPOINT, {method: 'POST', headers: {Authorization: auth, 'Content-Type': 'application/json'}, body: JSON.stringify([body]), signal: AbortSignal.timeout(90_000)});
    const data = await response.json();
    const task = data.tasks?.[0];
    // Large pages sent back to back get a "Payment Required" with money in the account. A pause clears it.
    if (task?.status_code === 40200 && refusals < 4) {
      refusals++;
      if (process.env.DATAFORSEO_PROGRESS) console.error(`Refused (${task.status_code}, cost ${data.cost}), waiting. Try ${refusals} of 4.`);
      await new Promise(done => setTimeout(done, pause * 2 ** refusals));
      continue;
    }
    if (task?.status_code !== 20000) throw new Error(`DataForSEO ${task?.status_code ?? data.status_code}: ${task?.status_message ?? data.status_message}`);
    refusals = 0;
    const result = task.result?.[0] ?? {};
    const items = result.items ?? [];
    for (const item of items) {
      const key = item.place_id ?? item.cid;
      if (!seen.has(key)) { seen.add(key); state.stores.push(toStore(item)); }
    }
    spent += data.cost ?? 0;
    Object.assign(state, {spentUsd: state.spentUsd + (data.cost ?? 0), total: result.total_count ?? state.total, offsetToken: result.offset_token ?? null, limit, fetchedAt: new Date().toISOString()});
    state.done = items.length < limit || !result.offset_token;
    save(path, state);
    if (process.env.DATAFORSEO_PROGRESS) console.error(`${state.stores.length} of ${state.total}, $${state.spentUsd.toFixed(3)}`);
    if (!state.done) await new Promise(done => setTimeout(done, pause));
  }
  return {path, spent, state};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = key => { const i = process.argv.indexOf(`--${key}`); return i < 0 ? undefined : process.argv[i + 1]; };
  const maxUsd = Number(arg('max-usd'));
  const {DATAFORSEO_LOGIN: login, DATAFORSEO_PASSWORD: password} = process.env;
  if (!(maxUsd > 0)) throw new Error('--max-usd is required.');
  if (!login || !password) throw new Error('Set DATAFORSEO_LOGIN and DATAFORSEO_PASSWORD.');
  const {path, spent, state} = await run({out: arg('out') ?? '.cache/dataforseo', name: arg('name') ?? 'us', near: arg('near'), title: arg('title'), since: arg('since'), neighborhoods: process.argv.includes('--neighborhoods'), maxUsd, auth: `Basic ${Buffer.from(`${login}:${password}`).toString('base64')}`});
  console.log(JSON.stringify({path, spentUsd: +spent.toFixed(5), stores: state.stores.length, total: state.total, complete: state.done}));
}
