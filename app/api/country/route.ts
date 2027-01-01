import {COUNTRY, groupByHours, lightDots, projectCountry, spread} from '@/lib/dot-map';
import {mapCities} from '@/components/directory/data';
import {allBundledStores} from '@/lib/locate';
import {shownScore} from '@/lib/score-view';

// Setting out the dots takes about a second, so it happens once, at build time.
export const dynamic = 'force-static';

/** More would run together on a map this small. */
const DOTS = 2400;

/** The dots of the start panel's map: positions, hours and score colors from an even sample of our list, no names. */
export function GET() {
  const all = allBundledStores(), step = Math.max(1, all.length / DOTS);
  const shown = Array.from({length: Math.min(all.length, DOTS)}, (_, i) => all[Math.floor(i * step)]).flatMap(store => { const at = projectCountry(store.location); return at ? [{store, at}] : []; });
  const at = spread(shown.map(({at}) => at), 6.5, {...COUNTRY, margin: 6}, {reach: 12});
  return Response.json({
    ...groupByHours(shown.map(({store}, i) => ({at: at[i], hours: store.openingHours, timezone: store.timezone}))),
    light: lightDots(shown.map(({store}, i) => ({at: at[i], score: shownScore(store.score)}))), cities: mapCities('thrift-stores'),
  });
}
