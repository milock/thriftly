/**
 * Saves store photos to the public photo store, and the list of stores that have one to private
 * storage. Google's own photo links stop working after four weeks, so the site never uses them.
 *   node scripts/upload-photos.mjs <folder with <cid>.webp> <folder with small <cid>.webp>
 * Uploads what is not in the last list, .cache/dataforseo/photos.json. --all uploads everything.
 * Set STORE_DATA_KEY_FILE to a file with a temporary upload key.
 */
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {presignUrl} from '@vercel/blob';

const SERVICE = 'https://thriftly-store-photos-mikejlock-7959s-projects.vercel.app/api/link';
const LIST = '.cache/dataforseo/photos.json', AT_ONCE = 24;
const [large, small] = process.argv.slice(2);
const key = readFileSync(process.env.STORE_DATA_KEY_FILE, 'utf8').trim();

let signed;
async function token() {
  if (!signed || signed.validUntil - Date.now() < 5 * 60_000) {
    const reply = await fetch(SERVICE, {method: 'POST', headers: {authorization: `Bearer ${key}`, 'content-type': 'application/json'}, body: JSON.stringify({operation: 'put-photos'})});
    if (!reply.ok) throw new Error(`No upload link: ${reply.status}`);
    signed = await reply.json();
  }
  return signed;
}
async function upload(pathname, file) {
  for (let attempt = 1; ; attempt++) {
    const {presignedUrl} = await presignUrl(await token(), {operation: 'put', access: 'public', pathname, allowOverwrite: true, cacheControlMaxAge: 365 * 86_400});
    const reply = await fetch(presignedUrl, {method: 'PUT', headers: {'content-type': 'image/webp'}, body: readFileSync(file)}).catch(error => ({ok: false, status: error.message}));
    if (reply.ok) return (await reply.json()).url;
    if (attempt === 4) throw new Error(`${pathname}: ${reply.status} ${reply.text ? (await reply.text()).slice(0, 200) : ''}`);
    await new Promise(done => setTimeout(done, 1000 * 2 ** attempt));
  }
}

const known = new Set(existsSync(LIST) && !process.argv.includes('--all') ? JSON.parse(readFileSync(LIST, 'utf8')) : []);
const names = readdirSync(small).filter(name => /^\d+\.webp$/.test(name) && existsSync(join(large, name)) && !known.has(name.slice(0, -5)));
const save = () => writeFileSync(LIST, JSON.stringify([...known].sort()));
await token();
let next = 0, failed = 0;
await Promise.all(Array.from({length: AT_ONCE}, async () => {
  while (next < names.length && failed < 20) {
    const name = names[next++];
    try {
      const [url] = await Promise.all([upload(`large/${name}`, join(large, name)), upload(`small/${name}`, join(small, name))]);
      if (known.size === 0) console.log(url);
      known.add(name.slice(0, -5));
      if (known.size % 1000 === 0) { save(); console.log(known.size); }
    } catch (error) { failed++; console.error(error.message); }
  }
}));
save();
console.log({photos: known.size, failed});
if (failed) process.exit(1);
