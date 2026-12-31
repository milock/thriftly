import {useLocale} from 'next-intl';
import type {MapMarker} from '@/components/dot-map';
import {AreaMarkers, type PlacedMarker} from '@/components/dot-map/area-markers';
import {CenterMark} from '@/components/dot-map/area-names';
import {MarkersKey} from '@/components/dot-map/map-key';
import {furthestMiles, LAYOUTS, placeCenter, placeMarkers, type Point} from '@/lib/dot-map';
import {formatWholeMiles} from '@/lib/format';
import type {LatLng} from '@/lib/types';
import {cn} from '@/lib/utils';

/** The outer ring's radius, in percent of the map's height. The rest is room for a marker on the ring. */
const REACH = 41;
const RINGS = [1, 2, 3, 5, 10, 15, 20, 30, 50];

/**
 * The surroundings of a city with a few stores. A map fitted to so few places puts the
 * city in a corner and cuts its rings, so here the city stays in the middle and the smallest
 * round distance that reaches every store is one whole ring.
 */
export function SmallCityMap({label, markers, center, city}: {label: string; markers: readonly MapMarker[]; center: LatLng; city: string}) {
  const locale = useLocale();
  // One to three stores need only a glance, so the picture is shorter.
  const aspect = markers.length > 3 ? 1.25 : 1.6;
  const furthest = furthestMiles(center, markers.map(marker => marker.location));
  const outer = RINGS.find(miles => miles >= furthest) ?? Math.ceil(furthest);
  const rings = outer > 1 && outer % 2 === 0 ? [outer / 2, outer] : [outer];
  const middle: Point = [50, 50], down = REACH / outer;
  const at = markers.map(({location}): Point => [
    50 + (location.lon - center.lon) * 69 * Math.cos(center.lat * Math.PI / 180) * down / aspect,
    50 - (location.lat - center.lat) * 69 * down,
  ]);
  const [narrow, wide] = [LAYOUTS.narrow, LAYOUTS.wide].map(px => {
    const mark = placeCenter(middle, city, at, px, aspect);
    return {spot: mark.spot, placed: placeMarkers(at, px, aspect, mark.clear)};
  });
  const placed: PlacedMarker[] = markers.map(({id, label, number, href, hours, timezone}, i) => ({id, label, number, href, hours, timezone, at: [narrow.placed[i], wide.placed[i]]}));
  // The labels go to the end of the rings with fewer stores near it.
  const clear = (y: number) => Math.min(...at.map(([x, dy]) => Math.hypot((x - 50) * aspect, dy - y)));
  const side = clear(50 + REACH) > clear(50 - REACH) ? 1 : -1;
  return (
    <figure className="@container w-full lg:mx-auto lg:max-w-[calc(1.25*(100dvh-13rem))]">
      <div role="group" aria-label={label} className="surface relative overflow-hidden" style={{aspectRatio: aspect}}>
        <svg aria-hidden viewBox={`0 0 ${100 * aspect} 100`} className="absolute inset-0 size-full">
          {rings.map(miles => <circle key={miles} className="map-lines fill-none stroke-track" strokeWidth={1.5} cx={50 * aspect} cy={50} r={miles * down} />)}
          {/* A marker that had to step aside keeps a line to its real position, as on the larger map. */}
          {[narrow, wide].map(({placed}, layout) => (
            <g key={layout} className={cn('fill-foreground stroke-foreground', layout ? 'hidden @lg:inline' : '@lg:hidden')}>
              {placed.map(({x, y, from}, i) => from && <g key={i}><path className="map-lines opacity-40" strokeWidth={1} d={`M${from[0] * aspect} ${from[1]}L${x * aspect} ${y}`} /><path className="map-lines" strokeWidth={4} strokeLinecap="round" d={`M${from[0] * aspect} ${from[1]}h0`} /></g>)}
            </g>
          ))}
        </svg>
        {rings.map(miles => <span key={miles} aria-hidden className="absolute left-1/2 -translate-1/2 bg-card px-1 text-[13px] leading-none whitespace-nowrap text-muted-foreground" style={{top: `${50 + side * miles * down}%`}}>{formatWholeMiles(miles, locale)}</span>)}
        <CenterMark at={middle} name={city} spots={[narrow.spot, wide.spot]} />
        <AreaMarkers markers={placed} />
      </div>
      <MarkersKey markers={placed} />
    </figure>
  );
}
