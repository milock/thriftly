import {PARTS, type PartKey} from '@/lib/store-score';
import type {StoreScore} from '@/lib/types';

export const PART_KEYS = Object.keys(PARTS) as PartKey[];

export type ScoreRow = {
  key: PartKey;
  /** Whole points this part adds, and the most it can. The rows add up to the score shown. */
  points: number; most: number;
  /** False when we know nothing about it, so it counts as at a typical shop. */
  known: boolean;
};

/** The score as shown: a whole number, or null when too few people have rated the store. */
export const shownScore = (score: StoreScore): number | null => score.total === null ? null : Math.round(score.total);

export function scoreRows(score: StoreScore): ScoreRow[] {
  const exact = PART_KEYS.map(key => (score.parts[key] ?? PARTS[key].typical) * PARTS[key].weight);
  const points = exact.map(Math.floor);
  // What rounding down leaves over goes to the parts that lost the most.
  const left = Math.round(score.total ?? score.sort) - points.reduce((sum, value) => sum + value, 0);
  [...exact.keys()].sort((a, b) => exact[b] % 1 - exact[a] % 1).slice(0, Math.max(0, left)).forEach(i => points[i]++);
  return PART_KEYS.map((key, i) => ({key, points: points[i], most: PARTS[key].weight * 100, known: score.parts[key] !== null}));
}

export type ScoreSpread = {bins: number[]; low: number; high: number};
/** How many stores there are at each five points, and the scores that hold the middle half. */
export function scoreSpread(totals: readonly number[]): ScoreSpread {
  const sorted = [...totals].sort((a, b) => a - b), bins = Array<number>(20).fill(0);
  for (const total of sorted) bins[Math.min(19, Math.floor(total / 5))]++;
  const at = (share: number) => Math.round(sorted[Math.floor((sorted.length - 1) * share)] ?? 0);
  return {bins, low: at(0.25), high: at(0.75)};
}

type Ranked = {score: StoreScore; distanceMiles: number};
/** Highest score first, then the closest. Stores without a score come after every store that has one. */
export const byScore = (a: Ranked, b: Ranked): number =>
  Number(a.score.total === null) - Number(b.score.total === null) || b.score.sort - a.score.sort || a.distanceMiles - b.distanceMiles;
