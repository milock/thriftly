import {storeLabel} from '@/lib/store-link';
import type {Store} from '@/lib/types';

export type StorePlace = {text: string; is: 'neighborhood' | 'locality' | 'street'};

/**
 * What tells a store apart from others of the same name in one list: its neighborhood or
 * town when no other has it, and its street when they share those too.
 */
export function distinctPlaces(stores: readonly Store[]): Map<string, StorePlace> {
  const groups = new Map<string, Store[]>();
  for (const store of stores) groups.set(storeLabel(store), [...(groups.get(storeLabel(store)) ?? []), store]);
  const places = new Map<string, StorePlace>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const store of group) {
      const is = (['neighborhood', 'locality'] as const).find(key => store[key] && group.filter(other => other[key] === store[key]).length === 1)
        ?? (store.street ? 'street' : store.neighborhood ? 'neighborhood' : 'locality');
      if (store[is]) places.set(store.id, {text: store[is]!, is});
    }
  }
  return places;
}
