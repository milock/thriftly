/**
 * Writes data/tract-areas.json: every U.S. census tract as [latitude, longitude, area points, people],
 * for the neighborhood part of the Thrift score (lib/area.ts). Run it once a year, when the Census
 * Bureau publishes new five-year figures.
 *   node --import tsx scripts/build-tract-areas.mjs [year]
 */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {normalize} from '../lib/scoring.ts';
import {REFERENCE_RANGES, WEIGHTS} from '../lib/reference-ranges.ts';

const year = process.argv[2] ?? '2024', BASE = 'https://www2.census.gov';
const get = async url => { const reply = await fetch(url); if (!reply.ok) throw new Error(`${url}: ${reply.status}`); return Buffer.from(await reply.arrayBuffer()); };
async function table(name, columns) {
  const lines = (await get(`${BASE}/programs-surveys/acs/summary_file/${year}/table-based-SF/data/5YRData/acsdt5y${year}-${name}.dat`)).toString().split('\n');
  const at = columns.map(column => lines[0].split('|').indexOf(`${name.toUpperCase()}_E${column}`));
  if (at.includes(-1)) throw new Error(`${name} has other columns now.`);
  // The bureau writes large negative numbers for "not published".
  return new Map(lines.filter(line => line.startsWith('1400000US')).map(line => { const cells = line.split('|'); return [cells[0].slice(9), at.map(i => cells[i] !== '' && Number(cells[i]) >= 0 ? Number(cells[i]) : null)]; }));
}

const [home, income, rent, people, school] = await Promise.all([
  table('b25077', ['001']), table('b19013', ['001']), table('b25064', ['001']), table('b01003', ['001']), table('b15003', ['001', '022', '023', '024', '025']),
]);
const folder = mkdtempSync(join(tmpdir(), 'tracts-'));
writeFileSync(join(folder, 'tracts.zip'), await get(`${BASE}/geo/docs/maps-data/data/gazetteer/${year}_Gazetteer/${year}_Gaz_tracts_national.zip`));
const places = execFileSync('unzip', ['-p', join(folder, 'tracts.zip')], {maxBuffer: 1e8}).toString('latin1').split('\n').map(line => line.split(/[\t|]/).map(cell => cell.trim()));
rmSync(folder, {recursive: true});
const id = places[0].indexOf('GEOID'), lat = places[0].indexOf('INTPTLAT'), lon = places[0].indexOf('INTPTLONG');
const rows = places.slice(1).flatMap(cells => {
  const tract = cells[id], count = people.get(tract)?.[0], grown = school.get(tract);
  if (!count) return [];
  const values = {medianHomeValue: home.get(tract)[0], medianHouseholdIncome: income.get(tract)[0], medianGrossRent: rent.get(tract)[0], pctBachelorsPlus: grown[0] ? 100 * grown.slice(1).reduce((sum, value) => sum + value, 0) / grown[0] : null};
  const known = Object.keys(WEIGHTS).filter(key => values[key] !== null), weight = known.reduce((sum, key) => sum + WEIGHTS[key], 0);
  if (weight < 0.5) return [];
  return [[+(+cells[lat]).toFixed(4), +(+cells[lon]).toFixed(4), Math.round(known.reduce((sum, key) => sum + WEIGHTS[key] * normalize(values[key], REFERENCE_RANGES[key]), 0) / weight), count]];
});
writeFileSync('data/tract-areas.json', `[\n${rows.map(row => JSON.stringify(row)).join(',\n')}\n]\n`);
console.log(`${rows.length} tracts.`);
