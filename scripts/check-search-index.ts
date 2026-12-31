/**
 * Daily: sends Google the sitemap again, checks up to 2,000 pages for their index status, and keeps a log.
 *   node --import tsx scripts/check-search-index.ts [--limit 2000]
 * GOOGLE_SEARCH_CONSOLE_KEY holds the JSON key of a Google service account that is a "Full" user of the property.
 * Google offers no way to press "Request indexing" from a script, so the report lists ten pages for a person.
 */
import {createSign} from 'node:crypto';
import {appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dayLog, DAILY_CHECKS, pagesToCheck, pagesToRequest, report, type IndexState} from '../lib/search-index';
import {SITE_URL} from '../lib/seo';

const DIR = '.cache/search-index', FILE = `${DIR}/state.json`;
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

async function signIn(): Promise<string> {
  const key = JSON.parse(process.env.GOOGLE_SEARCH_CONSOLE_KEY ?? '') as {client_email: string; private_key: string};
  const now = Math.floor(Date.now() / 1000), part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${part({alg: 'RS256', typ: 'JWT'})}.${part({iss: key.client_email, scope: 'https://www.googleapis.com/auth/webmasters', aud: TOKEN_URL, iat: now, exp: now + 3600})}`;
  const assertion = `${body}.${createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')}`;
  const reply = await fetch(TOKEN_URL, {method: 'POST', body: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion})});
  if (!reply.ok) throw new Error(`Google sign-in failed: ${reply.status}`);
  return (await reply.json()).access_token;
}

async function main() {
  const at = process.argv.indexOf('--limit'), limit = Math.min(DAILY_CHECKS, at < 0 ? DAILY_CHECKS : Number(process.argv[at + 1]));
  const headers = {authorization: `Bearer ${await signIn()}`, 'content-type': 'application/json'};
  const sites = await fetch('https://www.googleapis.com/webmasters/v3/sites', {headers});
  if (!sites.ok) throw new Error(`Could not list Search Console properties: ${sites.status}`);
  const names = ((await sites.json()).siteEntry ?? []).map((site: {siteUrl: string}) => site.siteUrl) as string[];
  const property = names.find(name => name === `sc-domain:${new URL(SITE_URL).hostname.replace('www.', '')}`) ?? names.find(name => name === `${SITE_URL}/`);
  if (!property) throw new Error('The service account is not a user of the Thriftly property in Search Console.');

  const sent = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/sitemaps/${encodeURIComponent(`${SITE_URL}/sitemap.xml`)}`, {method: 'PUT', headers});
  console.log(sent.ok ? 'Sitemap sent.' : `Google refused the sitemap: ${sent.status}`);

  const live = await fetch(`${SITE_URL}/sitemap.txt`);
  const urls = live.ok ? (await live.text()).split('\n').filter(line => line.startsWith(SITE_URL)) : [];
  if (!urls.length) throw new Error(`Could not read the live sitemap: ${live.status}`);
  const state: IndexState = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {pages: {}, days: []};
  const now = new Date().toISOString(), before = structuredClone(state.pages), checked: string[] = [];
  const queue = pagesToCheck(urls, state, now, limit);
  let stopped = '', next = Date.now();
  await Promise.all(Array.from({length: 8}, async () => {
    for (let url = queue.shift(); url && !stopped; url = queue.shift()) {
      // At most 500 a minute. Google allows 600.
      next = Math.max(next, Date.now()) + 120;
      await new Promise(resolve => setTimeout(resolve, next - Date.now()));
      const reply = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {method: 'POST', headers, body: JSON.stringify({inspectionUrl: url, siteUrl: property})});
      if (reply.status === 429 || reply.status === 403 || reply.status === 401) { stopped = `Google stopped the checks: ${reply.status}`; break; }
      if (!reply.ok) continue; // A passing fault. The page is still first in line tomorrow.
      const {inspectionResult: result} = await reply.json(), status = result.indexStatusResult ?? {};
      state.pages[url] = {...state.pages[url], checkedAt: now, indexed: status.verdict === 'PASS', state: status.coverageState ?? 'Unknown', crawledAt: status.lastCrawlTime, link: result.inspectionResultLink};
      checked.push(url);
    }
  }));
  if (stopped) console.log(stopped);
  if (!checked.length && queue.length) throw new Error('No page could be checked.');

  state.days = [...state.days.filter(day => day.date !== now.slice(0, 10)), dayLog(urls, before, state.pages, checked, now)];
  const requests = pagesToRequest(urls, state, now);
  const text = report(urls, state, requests);
  for (const url of requests) state.pages[url].suggestedAt = now;
  mkdirSync(DIR, {recursive: true});
  writeFileSync(FILE, JSON.stringify(state));
  console.log(text.split('\n').slice(0, 3).join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}

main().catch(error => { console.error((error as Error).message); process.exit(1); });
