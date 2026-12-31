/**
 * Moves pulled listings and finished summaries between .cache/dataforseo and private storage,
 * because this repository is public. services/store-data hands out the short-lived links.
 *   node scripts/listing-storage.mjs pull            listings and earlier summaries
 *   node scripts/listing-storage.mjs push            summaries
 *   node scripts/listing-storage.mjs push-listings   listings, after a new pull
 *   node scripts/listing-storage.mjs pull-index | push-index   the log of the daily Google index check
 * In GitHub Actions the job signs in by itself (permissions: id-token: write).
 * Elsewhere set STORE_DATA_KEY_FILE to a file with a temporary upload key.
 */
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {gunzipSync, gzipSync} from 'node:zlib';

const SERVICE = process.env.STORE_DATA_URL ?? 'https://thriftly-store-data-mikejlock-7959s-projects.vercel.app/api/link';
const ROOT = '.cache/dataforseo', SUMMARIES = `${ROOT}/summaries.json`;
const INDEX = '.cache/search-index/state.json';
const PULLED = ['us.json', 'us-goodwill.json', 'looked-up.json', 'look-ups.json'];

async function signIn() {
  if (process.env.STORE_DATA_KEY_FILE) return readFileSync(process.env.STORE_DATA_KEY_FILE, 'utf8').trim();
  const {ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: token} = process.env;
  if (!url) throw new Error('Run this in GitHub Actions, or set STORE_DATA_KEY_FILE.');
  const reply = await fetch(`${url}&audience=thriftly-store-data`, {headers: {authorization: `Bearer ${token}`}});
  if (!reply.ok) throw new Error(`GitHub sign-in failed: ${reply.status}`);
  return (await reply.json()).value;
}
async function link(file, operation) {
  const reply = await fetch(SERVICE, {method: 'POST', headers: {authorization: `Bearer ${await signIn()}`, 'content-type': 'application/json'}, body: JSON.stringify({file, operation})});
  if (!reply.ok) throw new Error(`No link for ${file}: ${reply.status}`);
  return (await reply.json()).url;
}
async function download(file) {
  const reply = await fetch(await link(file, 'get'));
  if (reply.status === 404) return null;
  if (!reply.ok) throw new Error(`Could not read ${file}: ${reply.status}`);
  return Buffer.from(await reply.arrayBuffer());
}
async function upload(file, body) {
  const reply = await fetch(await link(file, 'put'), {method: 'PUT', body});
  if (!reply.ok) throw new Error(`Could not save ${file}: ${reply.status}`);
  console.log(`Saved ${file} (${(body.length / 1e6).toFixed(1)} MB).`);
}

const command = process.argv[2];
if (command === 'pull') {
  mkdirSync(ROOT, {recursive: true});
  const listings = await download('listings.tar.gz');
  if (!listings) throw new Error('No listings in storage.');
  execFileSync('tar', ['-C', ROOT, '-xzf', '-', ...PULLED], {input: listings});
  const summaries = await download('summaries.json.gz');
  if (summaries) writeFileSync(SUMMARIES, gunzipSync(summaries));
  console.log(`Listings ready. ${summaries ? 'Earlier summaries found.' : 'No earlier summaries.'}`);
} else if (command === 'push') {
  if (!existsSync(SUMMARIES)) throw new Error('No summaries to save.');
  await upload('summaries.json.gz', gzipSync(readFileSync(SUMMARIES)));
} else if (command === 'push-listings') {
  await upload('listings.tar.gz', execFileSync('tar', ['-C', ROOT, '-czf', '-', ...PULLED], {maxBuffer: 1e9}));
} else if (command === 'pull-index') {
  const state = await download('search-index.json.gz');
  mkdirSync('.cache/search-index', {recursive: true});
  if (state) writeFileSync(INDEX, gunzipSync(state));
  console.log(state ? 'Earlier log found.' : 'No earlier log.');
} else if (command === 'push-index') {
  await upload('search-index.json.gz', gzipSync(readFileSync(INDEX)));
} else throw new Error('Use pull, push, push-listings, pull-index or push-index.');
