import type {Week} from '@/lib/hours';

/**
 * The Thrift score, 0 to 100: shopper ratings, what reviews mention, opening hours and the range
 * of goods. Each part has its own 0 to 100 points and a fixed weight, and the parts add up to the
 * score. A part we know nothing about gets a typical shop's points. Not yet used by the site.
 */
export const THRIFT_SCORE_MODEL = 'thrift-v1';
export const PARTS = {
  // `typical` is the national average of the part, from 26,095 open shops. Refit with the data.
  ratings: {weight: 0.50, typical: 65},
  reviews: {weight: 0.20, typical: 74},
  hours: {weight: 0.15, typical: 84},
  range: {weight: 0.15, typical: 70},
} as const;
export type PartKey = keyof typeof PARTS;
/** Added to every store's own ratings, so a few ratings cannot outrank a long record. */
export const TYPICAL_RATINGS = {stars: 4.3, count: 10} as const;
/** No score is shown below this. */
export const MIN_RATINGS = 5;
/** A topic counts once it has this many mentions and is raised in 1% of the ratings. */
const MIN_MENTIONS = 3, MIN_SHARE = 0.01;

export interface ScoreInput {
  /** Ratings at each star level, keyed "1" to "5". */
  ratingDistribution?: Record<string, number> | null;
  /** Phrases that reviews mention, with counts. */
  reviewTopics?: Record<string, number> | null;
  category?: string | null;
  additionalCategories?: readonly string[] | null;
  /** From parseHours. */
  hours?: Week | null;
  /** Days (0 = Monday) whose listed hours are a holiday's, from holidayDays in lib/enriched-store.ts. */
  holidayDays?: readonly number[];
}

export interface ScorePart {
  weight: number;
  /** 0 to 100. A typical shop's points when `known` is false. */
  points: number;
  known: boolean;
  /** What the part adds to the score: weight times points. */
  contribution: number;
}
export type TopicTheme = 'staff' | 'prices' | 'selection' | 'cleanliness' | 'organization' | 'lines' | 'payment' | 'fittingRooms';
export interface TopicSign {theme: TopicTheme; phrase: string; mentions: number}
export type Department = 'clothing' | 'shoesAndBags' | 'jewelry' | 'furniture' | 'homeGoods' | 'booksAndMedia' | 'kids' | 'electronics' | 'antiquesAndArt' | 'building';

export interface ThriftScore {
  model: typeof THRIFT_SCORE_MODEL;
  /** Null with too few ratings, which means unknown, never bad. Round only for display. */
  total: number | null;
  /** Always a number, for sorting. A store we know nothing about sorts as a typical one. */
  sortValue: number;
  parts: Record<PartKey, ScorePart>;
  /** The facts behind the parts, to show beside them. */
  facts: {
    ratingCount: number;
    average: number | null;
    goodSigns: TopicSign[];
    warnings: TopicSign[];
    /** Useful before a visit and never scored: cash only, no fitting rooms. */
    goodToKnow: TopicSign[];
    departments: Department[];
    daysOpen: number | null;
    openWeekends: boolean | null;
    openEvenings: boolean | null;
  };
}

const clamp = (value: number) => Math.min(100, Math.max(0, value));

/** 3 stars is 0 points and 5 stars is 100: nearly every shop is in between. */
function ratingPart(distribution: ScoreInput['ratingDistribution']) {
  const listed = [1, 2, 3, 4, 5].map(star => distribution?.[star] ?? 0);
  const counts = listed.every(count => Number.isSafeInteger(count) && count >= 0) ? listed : [];
  const ratingCount = counts.reduce((sum, count) => sum + count, 0);
  const stars = counts.reduce((sum, count, i) => sum + count * (i + 1), 0);
  const adjusted = (stars + TYPICAL_RATINGS.stars * TYPICAL_RATINGS.count) / (ratingCount + TYPICAL_RATINGS.count);
  return {ratingCount, average: ratingCount ? stars / ratingCount : null, points: ratingCount ? clamp((adjusted - 3) * 50) : null};
}

const PEOPLE = '(staff|employees?|people|owners?|volunteers?|team|cashiers?|workers?|manager|associates?|clerks?)';
const KIND = '(friendly|helpful|kind|nice|sweet|pleasant|polite|courteous|welcoming|honest|knowledgeable|informative|caring|respectful|happy|cheerful|fantastic|amazing|personable|accommodating)';
/** First match wins. Topics such as "cleanliness" or "pricing" are left out: they are raised in praise and in complaint. */
const TOPIC_RULES: [TopicTheme, 'good' | 'warning' | 'know', RegExp][] = [
  ['payment', 'know', /^cash[- ]only$/],
  ['fittingRooms', 'know', /^no (dressing|fitting|changing) rooms?$/],
  ['staff', 'warning', /\b(rude|rudeness|short staffed|unfriendly|unhelpful|unprofessional)\b/],
  ['staff', 'good', new RegExp(`\\b${KIND} ${PEOPLE}\\b`)],
  ['lines', 'warning', /\b(long (lines?|wait)|wait times?|crowded|crowds?)\b/],
  ['cleanliness', 'warning', /\b(dirty|filthy|smells?|odor|stains?|stained|bed ?bugs)\b/],
  ['cleanliness', 'good', /^(clean( \w+)?|tidy store|nice and tidy|spotless)$/],
  ['organization', 'warning', /\b(disorgani[sz]ed|unorgani[sz]ed|messy|clutter(ed)?)\b/],
  ['organization', 'good', /\b(organi[sz]ed|orderly|easy to find items)\b/],
  ['prices', 'warning', /\b(overpriced|expensive|high prices?)\b/],
  ['prices', 'good', /\b(bargains?|affordab\w+|budget-friendly|value for money)\b|^((good|great|amazing) (deals|buys)|(fair|reasonable|good|great|low) (pricing|prices))$/],
  ['selection', 'good', /^(wide|great|good|large|huge) (selection|variety)$|^(great|good|cool|fun|unique|rare) finds$|^variety of \w+$|^well[- ]stocked$/],
];
/** "No smell" is not a complaint. Checked after the "no fitting rooms" rules. */
const NEGATED = /^(no|not|never|without|fresh) /;

function topicSigns(topics: Record<string, number>, ratingCount: number) {
  const found = {good: new Map<TopicTheme, TopicSign>(), warning: new Map<TopicTheme, TopicSign>(), know: new Map<TopicTheme, TopicSign>()};
  for (const [phrase, mentions] of Object.entries(topics)) {
    if (!(mentions >= MIN_MENTIONS && mentions >= ratingCount * MIN_SHARE)) continue;
    const text = phrase.toLowerCase();
    const rule = TOPIC_RULES.find(([, , pattern]) => pattern.test(text));
    if (!rule || (rule[1] !== 'know' && NEGATED.test(text))) continue;
    const [theme, tone] = rule;
    // One review can raise two phrases of a theme, so keep the largest count, not the sum.
    if (mentions > (found[tone].get(theme)?.mentions ?? 0)) found[tone].set(theme, {theme, phrase, mentions});
  }
  const list = (signs: Map<TopicTheme, TopicSign>) => [...signs.values()].sort((a, b) => b.mentions - a.mentions);
  return {goodSigns: list(found.good), warnings: list(found.warning), goodToKnow: list(found.know)};
}

/** Silence says something only when enough people have rated the shop. */
const ENOUGH_TO_NOTICE = 30;
function reviewPoints({goodSigns, warnings}: Pick<ThriftScore['facts'], 'goodSigns' | 'warnings'>, ratingCount: number): number | null {
  if (!goodSigns.length && !warnings.length && ratingCount < ENOUGH_TO_NOTICE) return null;
  return clamp(60 + 15 * goodSigns.length - 30 * warnings.length);
}

const DEPARTMENTS: [Department, RegExp][] = [
  ['clothing', /cloth|apparel|jeans|shirt|dress(es)?\b|jacket|sweater|pants|\bcoats?\b|fashion|denim|gown/],
  ['shoesAndBags', /shoe|\bboots?\b|purse|handbag|sneaker|accessor/],
  ['jewelry', /jewel|earring/],
  ['furniture', /furniture|couch|\btables?\b|\blamps?\b|mattress|\bchairs?\b/],
  ['homeGoods', /houseware|home ?(goods|decor)|household|kitchen|glassware|\bdecor\b|linens|dishes/],
  ['booksAndMedia', /\bbooks?\b|\bdvds?\b|\bcds?\b|\brecords?\b|vinyl|movies|puzzles/],
  ['kids', /\bbaby|\bkids?\b|child|\btoys?\b|maternity/],
  ['electronics', /electronics|appliance|computer/],
  ['antiquesAndArt', /antique|collectib|\bart(work)?\b|paintings/],
  ['building', /building (materials|supplies)|\btools\b|cabinets|hardware|lumber/],
];
const NOT_GOODS = /^kid-friendly|donat|sell/;
/** Shops that sell many kinds of things. With one department found we have not seen the rest. */
const GENERAL = /^(thrift store|second hand store|donations center|non-profit organization|charity|discount store|consignment shop|store)?$/i;

function rangePart(input: ScoreInput) {
  const texts = [input.category, ...(input.additionalCategories ?? []), ...Object.keys(input.reviewTopics ?? {})]
    .flatMap(text => text && !NOT_GOODS.test(text.toLowerCase()) ? [text.toLowerCase()] : []);
  const departments = DEPARTMENTS.filter(([, pattern]) => texts.some(text => pattern.test(text))).map(([name]) => name);
  const known = departments.length > 1 || (departments.length === 1 && !GENERAL.test(input.category ?? ''));
  return {departments, points: known ? Math.min(100, 40 + 15 * departments.length) : null};
}

const EVENING = 18 * 60;
function hoursPart(week: Week | null | undefined, holidays: readonly number[] = []) {
  if (!week?.some(day => day.length)) return {daysOpen: null, openWeekends: null, openEvenings: null, points: null};
  // A shop that is shut on a holiday may well open on that day in a usual week, so leave the day out.
  const weekdays = [0, 1, 2, 3, 4].filter(day => week[day].length || !holidays.includes(day));
  const weekendDays = [5, 6].filter(day => week[day].length).length;
  const daysOpen = Math.round(5 * weekdays.filter(day => week[day].length).length / (weekdays.length || 1)) + weekendDays;
  const openEvenings = weekdays.some(day => week[day].some(([, end]) => end > EVENING));
  // Six days is a full week here: many good small shops rest one day.
  const points = 10 * Math.min(6, daysOpen) + (weekendDays ? 25 : 0) + (openEvenings || weekendDays === 2 ? 15 : 0);
  return {daysOpen, openWeekends: weekendDays > 0, openEvenings, points};
}

export function computeThriftScore(input: ScoreInput): ThriftScore {
  const ratings = ratingPart(input.ratingDistribution);
  const signs = topicSigns(input.reviewTopics ?? {}, ratings.ratingCount);
  const hours = hoursPart(input.hours, input.holidayDays);
  const range = rangePart(input);
  const part = (key: PartKey, points: number | null): ScorePart => {
    const {weight, typical} = PARTS[key], value = points ?? typical;
    return {weight, points: value, known: points !== null, contribution: weight * value};
  };
  const parts = {
    ratings: part('ratings', ratings.points),
    reviews: part('reviews', reviewPoints(signs, ratings.ratingCount)),
    hours: part('hours', hours.points),
    range: part('range', range.points),
  };
  const sortValue = Object.values(parts).reduce((sum, {contribution}) => sum + contribution, 0);
  return {
    model: THRIFT_SCORE_MODEL,
    total: ratings.ratingCount >= MIN_RATINGS ? sortValue : null,
    sortValue,
    parts,
    facts: {
      ratingCount: ratings.ratingCount, average: ratings.average, ...signs, departments: range.departments,
      daysOpen: hours.daysOpen, openWeekends: hours.openWeekends, openEvenings: hours.openEvenings,
    },
  };
}
