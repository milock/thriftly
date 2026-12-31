import {COUNTRY, groupByHours, projectCountry, spread} from '@/lib/dot-map';
import {allBundledStores} from '@/lib/locate';

// Setting out 2,400 dots takes about a second, so it happens once, at build time.
export const dynamic = 'force-static';

/** The dots of the start panel's map: positions and hours from our own list, no names. */
export function GET() {
  const shown = allBundledStores().flatMap(store => { const at = projectCountry(store.location); return at ? [{store, at}] : []; });
  const at = spread(shown.map(({at}) => at), 6.5, {...COUNTRY, margin: 6}, {reach: 12});
  return Response.json(groupByHours(shown.map(({store}, i) => ({at: at[i], hours: store.openingHours, timezone: store.timezone}))));
}
