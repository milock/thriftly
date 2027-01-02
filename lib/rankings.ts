import {areasOf} from '@/lib/areas';
import {storeBrandId} from '@/lib/brands';
import {getState} from '@/lib/cities';
import {allBundledStores} from '@/lib/locate';
import {parseRanking, type RankingQuery} from '@/lib/ranking-query';
import {isThrift} from '@/lib/store-kind';
import {MIN_RATINGS} from '@/lib/store-score';
import {getTown, townsInState} from '@/lib/towns';
import type {ScoredStore} from '@/lib/types';
import {toStateAbbr} from '@/lib/us-states';

const CATEGORIES: Record<NonNullable<RankingQuery['type']>, RegExp> = {
  thrift: /^(thrift store|second hand store|used clothing store|donations center)$/i,
  consignment: /consignment/i, vintage: /vintage/i, antiques: /antique|furniture/i, all: /^/,
};
/** The number a store is ranked by: its score, or its points for one part of it. Null when we do not know. */
export const rankedOn = (store: ScoredStore, by: RankingQuery['by']): number | null => by === 'score' ? store.score.total : store.score.total === null ? null : store.score.parts[by];

/** A town or neighborhood is offered once it has enough scored stores to rank. */
const ENOUGH = 3;
const enough = (stores: readonly ScoredStore[]) => stores.filter(store => store.score.total !== null).length >= ENOUGH;
export const rankedTowns = (code: string) => townsInState(code).filter(town => enough(town.stores));
export const rankedAreas = (town: string) => { const found = getTown(town); return found ? areasOf(found).filter(area => enough(area.stores)) : []; };

/** Every store that matches, best or worst first. Equal stores go by score, then by who has more ratings. */
export function rankStores(query: RankingQuery): ScoredStore[] {
  const code = query.state ? getState(query.state)?.code : undefined, town = query.city ? getTown(query.city) : undefined;
  const area = town && query.area ? areasOf(town).find(item => item.slug === `${town.slug}/${query.area}`) : undefined;
  const pool = area?.stores ?? town?.stores ?? allBundledStores().filter(store => !query.state || toStateAbbr(store.region) === code);
  const way = query.lowest ? 1 : -1;
  return pool.filter(store => !store.closure && rankedOn(store, query.by) !== null && (store.reviewCount ?? 0) >= Math.max(MIN_RATINGS, query.ratings)
    && (!query.shop || (query.shop === 'local' ? store.local : storeBrandId(store) === query.shop))
    && (query.type ? CATEGORIES[query.type].test(store.category ?? '') : isThrift(store)))
    .sort((a, b) => way * (rankedOn(a, query.by)! - rankedOn(b, query.by)!) || way * (a.score.sort - b.score.sort) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0) || a.id.localeCompare(b.id, 'en'));
}

/** What the page of a state, or of the country, shows before anyone filters. */
export const usualRanking = (state?: string): ScoredStore[] => { const query = parseRanking({}, state); return rankStores(query).slice(0, query.show); };
