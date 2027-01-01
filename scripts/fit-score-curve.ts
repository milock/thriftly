/**
 * Writes lib/score-curve.json: how each part of the Thrift score is spread across the country, so
 * that every part follows the same bell curve. Run it after a big change to the listings:
 *   node --import tsx scripts/build-site-stores.ts && node --import tsx scripts/fit-score-curve.ts
 * then build the stores again. Prints the spread of the finished score.
 */
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {parseHours} from '../lib/hours';
import {areaOf} from '../lib/area';
import type {StoreDetails} from '../lib/site-stores';
import {computeThriftScore, curved, MIN_RATINGS, PARTS, SPREAD, TYPICAL, type PartKey} from '../lib/store-score';
import type {ScoredStore} from '../lib/types';

const {open} = JSON.parse(readFileSync('data/site/stores.json', 'utf8')) as {open: ScoredStore[]};
const details = Object.assign({}, ...readdirSync('data/site/details').map(name => JSON.parse(readFileSync(`data/site/details/${name}`, 'utf8')))) as StoreDetails;
const area = areaOf(), stores = open.filter(store => (store.reviewCount ?? 0) >= MIN_RATINGS);
const measured = stores.map(store => computeThriftScore({...details[store.id], yelp: details[store.id].ratedOn?.yelp, category: store.category, hours: parseHours(store.openingHours), holidayDays: store.holidays, area: area(store.location)}).parts);

/** The bell curve's value for a share of the shops (Acklam's approximation, good to a millionth). */
function bell(share: number): number {
  const tail = (q: number) => (((((-7.784894002430293e-3 * q - 0.3223964580411365) * q - 2.400758277161838) * q - 2.549732539343734) * q + 4.374664141464968) * q + 2.938163982698783) / ((((7.784695709041462e-3 * q + 0.3224671290700398) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1);
  if (share < 0.02425) return tail(Math.sqrt(-2 * Math.log(share)));
  if (share > 1 - 0.02425) return -tail(Math.sqrt(-2 * Math.log(1 - share)));
  const q = share - 0.5, r = q * q;
  return (((((-39.69683028665376 * r + 220.9460984245205) * r - 275.9285104469687) * r + 138.357751867269) * r - 30.66479806614716) * r + 2.506628277459239) * q / (((((-54.47609879822406 * r + 161.5858368580409) * r - 155.6989798598866) * r + 66.80131188771972) * r - 13.28068155288572) * r + 1);
}

// Shops with a fair number of ratings on both sites show how much lower Yelp runs: YELP_RUNS_LOWER in lib/store-score.ts.
const gaps = stores.flatMap(store => { const on = details[store.id].ratedOn; return on && Math.min(on.google.count, on.yelp.count) >= 20 ? [on.google.rating - on.yelp.rating] : []; }).sort((a, b) => a - b);
if (gaps.length) console.log(`Yelp runs ${gaps[gaps.length >> 1].toFixed(2)} stars lower (${gaps.length} shops)`);

const curves = Object.fromEntries((Object.keys(PARTS) as PartKey[]).map(key => {
  const values = measured.flatMap(parts => parts[key].measured ?? []).sort((a, b) => a - b), steps: [number, number][] = [];
  // Up to 40 steps. Shops with the same value share the middle of their places.
  for (let i = 0; i <= 40; i++) {
    const value = values[Math.round(i / 40 * (values.length - 1))];
    if (steps.at(-1)?.[0] === +value.toFixed(3)) continue;
    const first = values.findIndex(other => other >= value), last = values.findLastIndex(other => other <= value);
    steps.push([+value.toFixed(3), +Math.min(100, Math.max(0, TYPICAL + SPREAD * bell((first + last + 1) / 2 / values.length))).toFixed(1)]);
  }
  console.log(key.padEnd(8), `known for ${Math.round(100 * values.length / stores.length)}%`, 'median', values[values.length >> 1].toFixed(1));
  return [key, steps];
})) as Record<PartKey, [number, number][]>;
writeFileSync('lib/score-curve.json', `{\n${Object.entries(curves).map(([key, steps]) => `${JSON.stringify(key)}: ${JSON.stringify(steps)}`).join(',\n')}\n}\n`);

const totals = measured.map(parts => (Object.keys(PARTS) as PartKey[]).reduce((sum, key) => sum + PARTS[key].weight * (parts[key].measured === null ? TYPICAL : curved(key, parts[key].measured!, curves[key])), 0));
const mean = totals.reduce((sum, value) => sum + value, 0) / totals.length, moment = (n: number) => totals.reduce((sum, value) => sum + (value - mean) ** n, 0) / totals.length, spread = Math.sqrt(moment(2));
console.log(`${totals.length} scores: average ${mean.toFixed(1)}, spread ${spread.toFixed(1)}, lean ${(moment(3) / spread ** 3).toFixed(2)}, tails ${(moment(4) / spread ** 4).toFixed(2)} (a bell curve has 0 and 3)`);
for (let low = 20; low < 100; low += 5) { const share = totals.filter(value => value >= low && value < low + 5).length / totals.length; console.log(`${low}-${low + 4}`.padEnd(6), '#'.repeat(Math.round(share * 200)), `${(share * 100).toFixed(1)}%`); }
