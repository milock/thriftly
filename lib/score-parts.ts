import {CATCHMENT_RADIUS_MILES, REFERENCE_RANGES, WEIGHTS} from '@/lib/reference-ranges';
import {VISIT_SCORE_MODEL} from '@/lib/visit-score';
import type {FactorKey, GoodsScore} from '@/lib/types';

/**
 * What the Visit score is made of, for the page that explains it. Weights and scales come from
 * the scoring code, so a change there changes the page. To add a part, such as ratings: add it
 * to SCORE_PARTS, read its value in `measured`, and name it in messages/score. The figure, the
 * table and the scales follow. __tests__/score-parts.test.ts fails while the parts listed here
 * do not add up to the live score.
 */
export type ScorePartKey = FactorKey | 'walkability';
export type ScoreUnit = 'dollars' | 'dollarsPerMonth' | 'percent' | 'index';

export interface ScorePart {
  key: ScorePartKey;
  /** The most points it can give, out of 100, when every part is known. */
  points: number;
  /** Where its own 0 to 100 scale starts and ends. */
  low: number;
  high: number;
  unit: ScoreUnit;
}

const CENSUS_UNITS: Record<FactorKey, ScoreUnit> = {
  medianHomeValue: 'dollars', medianHouseholdIncome: 'dollars', pctBachelorsPlus: 'percent', medianGrossRent: 'dollarsPerMonth',
};
const walkabilityPoints = VISIT_SCORE_MODEL.maxWalkabilityWeight * 100;

export const SCORE_PARTS: readonly ScorePart[] = [
  ...(Object.keys(WEIGHTS) as FactorKey[]).map((key): ScorePart => ({
    key, points: WEIGHTS[key] * (100 - walkabilityPoints), unit: CENSUS_UNITS[key],
    low: REFERENCE_RANGES[key].min, high: REFERENCE_RANGES[key].max,
  })),
  // The EPA index itself runs from 1 to 20.
  {key: 'walkability', points: walkabilityPoints, low: 1, high: 20, unit: 'index'},
];

export {CATCHMENT_RADIUS_MILES};

export interface MeasuredPart extends ScorePart {
  value: number;
  /** Where the value falls on the part's own scale, 0 to 100. */
  level: number;
  /** level × points / 100: what it adds to the score. */
  earned: number;
}

function measured(key: ScorePartKey, score: GoodsScore): {value: number | null; level: number} {
  if (key === 'walkability') {
    const part = score.visit?.components.walkability;
    return {value: part?.value ?? null, level: part?.normalized ?? 0};
  }
  return {value: score.factors[key].value, level: score.factors[key].normalized};
}

/** One store's score, part by part. Null when any part is unknown: such a store is no example. */
export function measuredParts(score: GoodsScore): MeasuredPart[] | null {
  const parts: MeasuredPart[] = [];
  for (const part of SCORE_PARTS) {
    const {value, level} = measured(part.key, score);
    if (value === null) return null;
    parts.push({...part, value, level, earned: level * part.points / 100});
  }
  return parts;
}

export interface ScoreSpread {
  /** Stores with a score. */
  count: number;
  /** Half of them score from `low` to `high`, a quarter below and a quarter above. */
  low: number;
  high: number;
  /** One in ten scores above this. */
  top: number;
  /** Stores per equal step of the scale, from 0 up. */
  bins: number[];
}

export function scoreSpread(totals: readonly number[], steps = 20): ScoreSpread {
  const sorted = [...totals].sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.floor(share * (sorted.length - 1))] ?? 0;
  const bins = Array<number>(steps).fill(0);
  for (const total of sorted) bins[Math.min(steps - 1, Math.floor(total / 100 * steps))]++;
  return {count: sorted.length, low: at(0.25), high: at(0.75), top: at(0.9), bins};
}
