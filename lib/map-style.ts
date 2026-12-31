import type {StyleSpecification} from 'maplibre-gl';

/** Greys only, taken from the page around the map (app/globals.css), so the pins are the one thing in color. */
export const MAP_COLORS = {
  light: {ground: '#f4f4f5', park: '#ececee', water: '#dcdde1', street: '#ffffff', road: '#ffffff', motorway: '#d4d4d9', edge: '#e4e4e7', border: '#c4c4cb', text: '#5f5f69', strong: '#33333a', halo: '#f7f7f8', pin: '#ffffff', none: '#a1a1aa'},
  dark: {ground: '#212125', park: '#27272b', water: '#17171a', street: '#2c2c31', road: '#36363c', motorway: '#45454d', edge: '#2c2c31', border: '#55555e', text: '#9d9da8', strong: '#d4d4d8', halo: '#1b1b1f', pin: '#18181b', none: '#71717a'},
} as const;

/** Free street tiles from OpenStreetMap data: https://openfreemap.org. No key and no charge per view. */
const TILES = 'https://tiles.openfreemap.org';
export const MAP_CREDIT = [['OpenFreeMap', 'https://openfreemap.org'], ['© OpenMapTiles', 'https://www.openmaptiles.org'], ['© OpenStreetMap', 'https://www.openstreetmap.org/copyright']] as const;

/** Streets, water, parks and place names in the site's own greys, and nothing else: no shops, no icons. */
export function mapStyle(dark: boolean): StyleSpecification {
  const c = MAP_COLORS[dark ? 'dark' : 'light'], source = 'streets';
  const kind = (...classes: string[]) => ['match', ['get', 'class'], classes, true, false] as never;
  const width = (...stops: number[]) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops] as never;
  const name = ['coalesce', ['get', 'name:en'], ['get', 'name']] as never;
  // A name may step to a side of its place when a pin is in the way.
  const sides = {'text-variable-anchor': ['center', 'top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9, 'text-justify': 'auto'} as never as object;
  const round = {'line-cap': 'round', 'line-join': 'round'} as const;
  const text = {'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-max-width': 8};
  const ink = (color: string) => ({'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.4});
  return {
    version: 8,
    glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
    sources: {[source]: {type: 'vector', url: `${TILES}/planet`}},
    layers: [
      {id: 'ground', type: 'background', paint: {'background-color': c.ground}},
      {id: 'park', type: 'fill', source, 'source-layer': 'park', paint: {'fill-color': c.park}},
      {id: 'wood', type: 'fill', source, 'source-layer': 'landcover', filter: kind('wood', 'grass'), paint: {'fill-color': c.park}},
      {id: 'water', type: 'fill', source, 'source-layer': 'water', paint: {'fill-color': c.water}},
      {id: 'river', type: 'line', source, 'source-layer': 'waterway', minzoom: 9, paint: {'line-color': c.water, 'line-width': width(9, 0.5, 16, 3)}},
      {id: 'street', type: 'line', source, 'source-layer': 'transportation', minzoom: 12, filter: kind('minor', 'service', 'tertiary'), layout: round, paint: {'line-color': c.street, 'line-width': width(12, 0.6, 16, 6, 18, 16)}},
      {id: 'road-edge', type: 'line', source, 'source-layer': 'transportation', minzoom: 11, filter: kind('primary', 'secondary', 'trunk'), layout: round, paint: {'line-color': c.edge, 'line-width': width(11, 2, 16, 11, 18, 24)}},
      {id: 'road', type: 'line', source, 'source-layer': 'transportation', minzoom: 8, filter: kind('primary', 'secondary', 'trunk'), layout: round, paint: {'line-color': c.road, 'line-width': width(8, 0.5, 11, 1.2, 16, 9, 18, 21)}},
      {id: 'motorway', type: 'line', source, 'source-layer': 'transportation', minzoom: 5, filter: kind('motorway'), layout: round, paint: {'line-color': c.motorway, 'line-width': width(5, 0.5, 11, 2, 16, 11, 18, 24)}},
      {id: 'state', type: 'line', source, 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4], paint: {'line-color': c.border, 'line-width': 1, 'line-dasharray': [3, 2]}},
      {id: 'road-name', type: 'symbol', source, 'source-layer': 'transportation_name', minzoom: 13, layout: {...text, 'symbol-placement': 'line', 'text-size': 11}, paint: ink(c.text)},
      {id: 'water-name', type: 'symbol', source, 'source-layer': 'water_name', layout: {...text, 'text-size': 11.5}, paint: ink(c.text)},
      {id: 'hood', type: 'symbol', source, 'source-layer': 'place', minzoom: 11, maxzoom: 16, filter: kind('suburb', 'quarter', 'neighbourhood'), layout: {...text, ...sides, 'text-size': 11.5, 'text-padding': 8}, paint: ink(c.text)},
      {id: 'town', type: 'symbol', source, 'source-layer': 'place', minzoom: 7, maxzoom: 15, filter: kind('town', 'village'), layout: {...text, ...sides, 'text-size': 12, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99]}, paint: ink(c.text)},
      {id: 'city', type: 'symbol', source, 'source-layer': 'place', maxzoom: 15, filter: kind('city'), layout: {...text, ...sides, 'text-font': ['Noto Sans Bold'], 'text-size': 13.5, 'symbol-sort-key': ['coalesce', ['get', 'rank'], 99]}, paint: ink(c.strong)},
    ],
  };
}
