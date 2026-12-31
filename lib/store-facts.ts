import type {StoreDetail} from '@/lib/site-stores';

// What a store's page and its Markdown copy both read from the listing's details.

/** Reviews mention a topic this often before it says something about the store. */
const LEAST_MENTIONS = 3;
export function topTopics(detail: StoreDetail, limit = 6): [topic: string, count: number][] {
  return Object.entries(detail.reviewTopics ?? {}).filter(([, count]) => count >= LEAST_MENTIONS).sort((a, b) => b[1] - a[1]).slice(0, limit);
}

/** Five stars first. Empty when too few people have rated the store for a chart. */
export function starCounts(detail: StoreDetail): [star: number, count: number][] {
  const stars = [5, 4, 3, 2, 1].map((star): [number, number] => [star, detail.ratingDistribution?.[star] ?? 0]);
  return stars.reduce((sum, [, count]) => sum + count, 0) >= 5 ? stars : [];
}

const ACCESS = {entrance: 'has_wheelchair_accessible_entrance', parking: 'has_wheelchair_accessible_parking', restroom: 'has_wheelchair_accessible_restroom'} as const;
const PLAN = {
  cash: ['requires_cash_only'], appointment: ['requires_appointments'],
  parking: ['has_parking_lot_free', 'has_parking_street_free', 'has_parking_garage_free'],
  buys: ['buys_goods_used'], delivery: ['has_delivery'],
} as const;
export type AccessKey = keyof typeof ACCESS;
export type PlanKey = keyof typeof PLAN;
/** What the listing says about getting in and about paying, by name. */
export function visitFacts(detail: StoreDetail): {access: AccessKey[]; plan: PlanKey[]} {
  const said = new Set(Object.values(detail.attributes ?? {}).flat());
  return {
    access: (Object.keys(ACCESS) as AccessKey[]).filter(key => said.has(ACCESS[key])),
    plan: (Object.keys(PLAN) as PlanKey[]).filter(key => PLAN[key].some(name => said.has(name))),
  };
}
