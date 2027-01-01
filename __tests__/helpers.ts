import {PARTS, type PartKey} from '@/lib/store-score';
import type {StoreScore} from '@/lib/types';

/** The same points, or none known, for all nine parts. */
export const allParts = <T extends number | null>(level: T) => Object.fromEntries(Object.keys(PARTS).map(key => [key, level])) as Record<PartKey, T>;

/** A Thrift score with every part at the same level. */
export const testScore = (total: number): StoreScore => ({total, sort: total, parts: allParts(total)});
export const UNSCORED: StoreScore = {total: null, sort: 70, parts: allParts(null)};
