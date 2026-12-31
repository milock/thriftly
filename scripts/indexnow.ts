/**
 * IndexNow submission (https://www.indexnow.org/documentation).
 *
 *   node --import tsx scripts/indexnow.ts fingerprints <out.json>
 *     Write a fingerprint of every data-driven page for the data in ./data.
 *   node --import tsx scripts/indexnow.ts changed <before.json> <after.json> [--dry-run]
 *     Submit every locale's URL for pages whose stores were added, removed or edited.
 *   node --import tsx scripts/indexnow.ts dates
 *     Update lib/page-dates.json, the dates in the sitemap, after a data change.
 *   node --import tsx scripts/indexnow.ts all [--dry-run]
 *     Submit every URL in the live sitemap (first submission, or after a site-wide change).
 *     It reads the live site because most stores are in private storage, not in ./data.
 *
 * Before sending, it checks that the live key file serves the key, so a submission
 * never goes out before the deployment that carries the key (and the changes) is live.
 */
import {appendFileSync, readFileSync, writeFileSync} from 'node:fs';
import {
  INDEXNOW_ENDPOINT, INDEXNOW_KEY, INDEXNOW_KEY_LOCATION,
  changedPaths, indexNowBatches, localizedUrls, pageFingerprints, sitemapUrls,
} from '../lib/indexnow';
import {SITE_URL} from '../lib/seo';
import {nextPageDates, serializePageDates, type PageDates} from '../lib/page-dates';

const [mode, ...rest] = process.argv.slice(2);
const dryRun = rest.includes('--dry-run');
const files = rest.filter(arg => !arg.startsWith('--'));

function summary(line: string) {
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n');
}

async function liveKeyMatches(): Promise<boolean> {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      const response = await fetch(INDEXNOW_KEY_LOCATION, {cache: 'no-store'});
      if (response.ok && (await response.text()).trim() === INDEXNOW_KEY) return true;
      console.log(`Key file attempt ${attempt}: HTTP ${response.status}`);
    } catch (error) {
      console.log(`Key file attempt ${attempt}: ${(error as Error).message}`);
    }
    await new Promise(resolve => setTimeout(resolve, 30_000));
  }
  return false;
}

async function liveSitemap(): Promise<string[]> {
  const response = await fetch(`${SITE_URL}/sitemap.txt`, {cache: 'no-store'});
  if (!response.ok) throw new Error(`The live sitemap answered HTTP ${response.status}; nothing was submitted.`);
  return sitemapUrls(await response.text());
}

async function submit(urls: string[]) {
  if (!urls.length) { summary('IndexNow: no changed pages to submit.'); return; }
  summary(`IndexNow: ${urls.length} URLs to submit.`);
  if (dryRun) { for (const url of urls.slice(0, 20)) console.log(url); return; }
  if (!(await liveKeyMatches())) {
    console.error(`::error::${INDEXNOW_KEY_LOCATION} does not serve the IndexNow key; nothing was submitted.`);
    process.exitCode = 1;
    return;
  }
  for (const batch of indexNowBatches(urls)) {
    const response = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: {'Content-Type': 'application/json; charset=utf-8'},
      body: JSON.stringify(batch),
    });
    const body = (await response.text()).slice(0, 500);
    summary(`IndexNow: HTTP ${response.status} for ${batch.urlList.length} URLs${body ? ` (${body})` : ''}`);
    // 200 = received, 202 = received while the key is still being validated.
    if (response.status !== 200 && response.status !== 202) {
      console.error(`::error::IndexNow rejected the submission with HTTP ${response.status}`);
      process.exitCode = 1;
      return;
    }
  }
}

async function main() {
if (mode === 'fingerprints' && files.length === 1) {
  const fingerprints = pageFingerprints();
  writeFileSync(files[0], JSON.stringify(fingerprints, null, 2) + '\n');
  console.log(`Wrote ${Object.keys(fingerprints).length} page fingerprints to ${files[0]}`);
} else if (mode === 'dates' && !files.length) {
  const file = 'lib/page-dates.json', before = JSON.parse(readFileSync(file, 'utf8')) as PageDates;
  const after = nextPageDates(before, pageFingerprints(), new Date().toISOString().slice(0, 10));
  writeFileSync(file, serializePageDates(after));
  console.log(`${Object.keys(after).filter(path => after[path] !== before[path] && after[path][0] !== before[path]?.[0]).length} page dates moved`);
} else if (mode === 'changed' && files.length === 2) {
  const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>;
  const paths = changedPaths(read(files[0]), read(files[1]));
  if (paths.length) summary(`Changed pages: ${paths.slice(0, 50).join(', ')}${paths.length > 50 ? ` and ${paths.length - 50} more` : ''}`);
  await submit(localizedUrls(paths));
} else if (mode === 'all') {
  await submit(await liveSitemap());
} else {
  console.error('Usage: indexnow.ts fingerprints <out.json> | dates | changed <before.json> <after.json> [--dry-run] | all [--dry-run]');
  process.exitCode = 2;
}
}

main().catch(error => { console.error(error); process.exitCode = 1; });
