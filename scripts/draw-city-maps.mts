/**
 * Draws public/maps/{city}.png, the map picture of each big city for image search and for sharing,
 * and data/city-maps.json, which the pages and the sitemap read. The pictures are committed, so a
 * build draws nothing. Run it when the scores have moved:
 *   node --import tsx scripts/build-site-stores.ts && node --import tsx scripts/draw-city-maps.mts [city-slug ...]
 * CHROMIUM_PATH names a browser other than Playwright's own.
 */
import {createServer} from 'node:http';
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {chromium} from 'playwright';
import sharp from 'sharp';
import {getCity} from '../lib/cities';
import {cityCentroid} from '../lib/city-data';
import {locateBundledStores} from '../lib/locate';
import {MAP_COLORS, mapStyle} from '../lib/map-style';
import {scoreColor, scoreInk} from '../lib/score-color';
import {byScore, shownScore} from '../lib/score-view';
import {storeLabel} from '../lib/store-link';
import {townName} from '../lib/towns';

const CITIES = ['new-york-ny', 'los-angeles-ca', 'chicago-il', 'houston-tx', 'phoenix-az', 'philadelphia-pa', 'san-antonio-tx', 'san-diego-ca', 'dallas-tx', 'austin-tx',
  'jacksonville-fl', 'fort-worth-tx', 'columbus-oh', 'charlotte-nc', 'indianapolis-in', 'san-francisco-ca', 'seattle-wa', 'denver-co', 'washington-dc', 'boston-ma'];
const WIDTH = 1600, HEIGHT = 840, MAP = 980, LISTED = 12;
const FILE = 'data/city-maps.json';

const text = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const html = (body: string, script: string) => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/maplibre.css"><style>
@font-face{font-family:Geist;src:url(/geist.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:${WIDTH}px;height:${HEIGHT}px;display:flex;font-family:Geist;color:#18181b;background:#fff;-webkit-font-smoothing:antialiased}
#map{width:${MAP}px;height:100%}aside{flex:1;padding:44px 44px 36px;display:flex;flex-direction:column;min-width:0}
h1{font-size:40px;line-height:1.08;letter-spacing:-.03em;font-weight:600;text-wrap:balance}h1+p{margin-top:10px;font-size:19px;color:#63636e}
ol{list-style:none;padding:0;margin:20px 0 auto}li{display:flex;align-items:center;gap:14px;height:${LISTED > 10 ? 45 : 52}px;border-top:1px solid #e4e4e7;font-size:19px}
li b{width:26px;font-weight:500;color:#63636e;font-variant-numeric:tabular-nums;text-align:right}li span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:550}li small{font-size:16px;color:#63636e;font-weight:400;margin-left:8px}
li i{font-style:normal;font-weight:600;width:42px;height:32px;border-radius:9px;display:grid;place-items:center;font-size:18px}
footer{display:flex;justify-content:space-between;align-items:baseline;font-size:15px;color:#63636e}footer strong{font-size:22px;letter-spacing:-.02em;color:#18181b;font-weight:600}
.pin{width:34px;height:34px;border-radius:50%;border:3px solid #fff;box-shadow:0 1px 5px #0004;display:grid;place-items:center;font:600 16px Geist}
</style>${body}<script type="module">${script}</script>`;

// Every file the page may ask for, read by name from this list only.
const MAPLIBRE = 'node_modules/maplibre-gl/dist';
const files = new Map<string, [string, string]>(Object.entries({
  '/maplibre.css': ['node_modules/maplibre-gl/dist/maplibre-gl.css', 'text/css'],
  '/geist.woff2': ['node_modules/geist/dist/fonts/geist-sans/Geist-Variable.woff2', 'font/woff2'],
  ...Object.fromEntries(readdirSync(MAPLIBRE).filter(name => name.endsWith('.mjs')).map(name => [`/lib/${name}`, [`${MAPLIBRE}/${name}`, 'text/javascript']])),
} as Record<string, [string, string]>));
let page = '';
const server = createServer((request, response) => {
  const [file, type] = files.get(request.url!) ?? ['', 'text/html'];
  response.writeHead(200, {'Content-Type': type}).end(file ? readFileSync(file) : page);
});
await new Promise<void>(ready => server.listen(0, '127.0.0.1', ready));
const base = `http://127.0.0.1:${(server.address() as {port: number}).port}/`;

mkdirSync('public/maps', {recursive: true});
const maps = JSON.parse(readFileSync(FILE, 'utf8'));
const month = new Date().toISOString().slice(0, 7), said = new Intl.DateTimeFormat('en', {month: 'long', year: 'numeric'}).format(new Date());
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']});
try {
  for (const slug of process.argv.length > 2 ? process.argv.slice(2) : CITIES) {
    const city = getCity(slug)!, center = cityCentroid(slug)!;
    const stores = locateBundledStores(center, city.radiusMiles).filter(store => shownScore(store.score) !== null).sort(byScore), best = stores.slice(0, LISTED);
    if (best.length < LISTED) throw new Error(`Only ${best.length} stores near ${slug}. Get the full store data first: scripts/build-site-stores.ts.`);
    const area = (store: typeof best[0]) => store.neighborhood ?? townName(store.locality, store.region ?? '');
    const lons = best.map(store => store.location.lon), lats = best.map(store => store.location.lat);
    const tile = (score: number) => `background:${scoreColor(score)};color:${scoreInk(score)}`;
    page = html(`<div id="map"></div><aside><h1>Best thrift stores in ${text(slug === 'washington-dc' ? 'Washington, DC' : city.city)}</h1><p>Highest Thrift scores, ${said}</p><ol>${best.map((store, i) => `<li><b>${i + 1}</b><span>${text(storeLabel(store))}<small>${text(area(store))}</small></span><i style="${tile(shownScore(store.score)!)}">${shownScore(store.score)}</i></li>`).join('')}</ol><footer><strong>thriftly.xyz</strong><span>${stores.length} stores scored</span></footer></aside>`, `
      import * as maplibre from '/lib/maplibre-gl.mjs';
      await document.fonts.load('600 16px Geist');
      maplibre.setWorkerUrl('/lib/maplibre-gl-worker.mjs');
      const map = new maplibre.Map({container: 'map', style: ${JSON.stringify(mapStyle(false))}, interactive: false, fadeDuration: 0, attributionControl: {compact: false}, bounds: ${JSON.stringify([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]])}, fitBoundsOptions: {padding: 80, maxZoom: 13.5}});
      const best = ${JSON.stringify(best.map((store, i) => ({at: [store.location.lon, store.location.lat], n: i + 1, style: tile(shownScore(store.score)!)})))};
      // A long name goes without its neighborhood rather than half of it.
      for (const name of document.querySelectorAll('li span')) if (name.scrollWidth > name.clientWidth) name.querySelector('small').remove();
      const points = list => ({type: 'geojson', data: {type: 'FeatureCollection', features: list.map(({at, color}) => ({type: 'Feature', geometry: {type: 'Point', coordinates: at}, properties: {color}}))}});
      map.on('load', () => {
        // Pins that would cover each other step apart.
        const spots = best.map(({at}) => map.project(at));
        for (let round = 0; round < 200; round++) for (let a = 0; a < spots.length; a++) for (let b = 0; b < a; b++) {
          const dx = spots[a].x - spots[b].x || 0.1, dy = spots[a].y - spots[b].y, away = Math.hypot(dx, dy), push = (36 - away) / 2;
          if (push > 0) { spots[a].x += dx / away * push; spots[a].y += dy / away * push; spots[b].x -= dx / away * push; spots[b].y -= dy / away * push; }
        }
        const placed = spots.map(spot => map.unproject(spot));
        map.addSource('dots', points(${JSON.stringify(stores.slice(LISTED).reverse().map(store => ({at: [store.location.lon, store.location.lat], color: scoreColor(shownScore(store.score)!)})))}));
        map.addLayer({id: 'dots', type: 'circle', source: 'dots', paint: {'circle-color': ['get', 'color'], 'circle-radius': 5, 'circle-stroke-width': 1.5, 'circle-stroke-color': '${MAP_COLORS.light.pin}'}}, 'road-name');
        // Place names keep clear of the pins.
        map.addSource('room', points(placed.map(({lng, lat}) => ({at: [lng, lat]}))));
        map.addLayer({id: 'room', type: 'symbol', source: 'room', layout: {'text-field': '00', 'text-size': 26, 'text-font': ['Noto Sans Regular'], 'text-allow-overlap': true}, paint: {'text-opacity': 0}});
        placed.forEach((spot, i) => { const pin = document.createElement('div'); pin.className = 'pin'; pin.style.cssText += best[i].style; pin.textContent = best[i].n; pin.style.zIndex = 20 - i; new maplibre.Marker({element: pin}).setLngLat(spot).addTo(map); });
        map.once('idle', () => { document.body.dataset.ready = ''; });
      });`);
    const tab = await browser.newPage({viewport: {width: WIDTH, height: HEIGHT}});
    tab.on('pageerror', error => console.error(slug, error.message));
    await tab.goto(base);
    await tab.waitForSelector('body[data-ready]', {timeout: 60_000});
    await sharp(await tab.screenshot()).png({palette: true, colours: 128, effort: 10}).toFile(`public/maps/thrift-stores-${slug}.png`);
    await tab.close();
    maps[slug] = {src: `/maps/thrift-stores-${slug}.png`, width: WIDTH, height: HEIGHT, month, areas: [...new Set(best.map(area))].slice(0, 5), stores: best.slice(0, 5).map(storeLabel)};
    console.log(slug, stores.length);
  }
  writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(CITIES.filter(slug => maps[slug]).map(slug => [slug, maps[slug]])), null, 2)}\n`);
} finally {
  await browser.close();
  server.close();
}
