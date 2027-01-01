import {shownScore} from '@/lib/score-view';
import type {LatLng, StoreScore} from '@/lib/types';

/** Two thousand stores as one short text: "34.0522,-118.2437,71;…". Best scores last, so they are drawn on top. */
export function packDots(stores: readonly {location: LatLng; score: StoreScore}[]): string {
  return stores.map(({location: {lat, lon}, score}) => ({lat, lon, score: shownScore(score)})).sort((a, b) => (a.score ?? -1) - (b.score ?? -1))
    .map(({lat, lon, score}) => `${+lat.toFixed(4)},${+lon.toFixed(4)},${score ?? ''}`).join(';');
}

export function unpackDots(text: string): {at: LatLng; score: number | null}[] {
  return text ? text.split(';').map(dot => { const [lat, lon, score] = dot.split(','); return {at: {lat: Number(lat), lon: Number(lon)}, score: score ? Number(score) : null}; }) : [];
}
