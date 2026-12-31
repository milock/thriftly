import type {StoreScore} from '@/lib/types';

/** A Thrift score with every part at the same level. */
export const testScore = (total: number): StoreScore => ({total, sort: total, parts: {ratings: total, reviews: total, hours: total, range: total}});
export const UNSCORED: StoreScore = {total: null, sort: 70, parts: {ratings: null, reviews: null, hours: null, range: null}};
