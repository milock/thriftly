import {z} from 'zod';
import {parseHours} from '@/lib/hours';
import {holidayHoursLikely} from '@/lib/store-status';

/** One listing as scripts/fetch-dataforseo-stores.mjs saves it. Only the fields read here. */
export type ListedStore = {
  placeId: string; cid: string; name: string; category?: string; additionalCategories?: string[];
  street?: string; city?: string; region?: string; zip?: string; address?: string;
  location: {lat: number; lon: number}; phone?: string; website?: string;
  openingHours?: string; status?: string; rating?: number; reviewCount?: number;
  ratingDistribution?: Record<string, number>; reviewTopics?: Record<string, number>;
  description?: string; image?: string; photoCount?: number; attributes?: Record<string, string[]>;
  sourceUpdatedAt?: string;
};

export const EnrichmentSchema = z.object({
  summary: z.string().describe('Two or three plain sentences, 35 to 65 words: what the shop sells and what a visit is like.'),
  bestFor: z.array(z.object({
    label: z.string().describe('Two to five words, such as "Clothing at low prices".'),
    facts: z.array(z.string()).describe('IDs of the facts this comes from.'),
  })).describe('Up to four reasons to pick this shop.'),
  goodToKnow: z.array(z.object({
    tip: z.string().describe('One short sentence a visitor can act on.'),
    facts: z.array(z.string()).describe('IDs of the facts this comes from.'),
  })).describe('Up to four practical points, the most useful first.'),
  searchDescription: z.string().describe('One sentence of 110 to 155 characters for a search result.'),
});
export type Enrichment = z.infer<typeof EnrichmentSchema>;

const words = (value: string) => value.replace(/^(has|is|sells|offers|pay|requires)_/, '').replace(/_/g, ' ');

/**
 * Days whose listed hours are a holiday's, not the usual ones. The source shows the seven
 * days from its last update, so a listing read on December 26 carries New Year's hours.
 */
export function holidayDays(updatedAt: string | undefined, timezone: string, openingHours?: string): number[] {
  const week = parseHours(openingHours);
  const start = updatedAt ? Date.parse(updatedAt.replace(' +00:00', 'Z').replace(' ', 'T')) : NaN;
  if (Number.isNaN(start)) return [];
  return Array.from({length: 7}, (_, i) => new Date(start + i * 86_400_000))
    .filter(date => holidayHoursLikely(date, timezone))
    .map(date => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(new Intl.DateTimeFormat('en-US', {weekday: 'short', timeZone: timezone}).format(date)))
    // A holiday with the same hours as the other weekdays changed nothing.
    .filter((day, _, days) => !week?.some((other, i) => !days.includes(i) && (i < 5) === (day < 5) && JSON.stringify(other) === JSON.stringify(week[day])));
}

/** Google's photo links stop working about 30 days after the listing was read. */
export function photoStillWorks(updatedAt: string | undefined, now = new Date()): boolean {
  const read = updatedAt ? Date.parse(updatedAt.replace(' +00:00', 'Z').replace(' ', 'T')) : NaN;
  return now.getTime() - read < 27 * 86_400_000;
}

/** The only things the model is shown, each with an ID it must cite. Hours and access stay out: the page shows those itself. */
export function storeFacts(store: ListedStore): Record<string, string> {
  const facts: Record<string, string> = {name: store.name};
  if (store.city) facts.place = [store.city, store.region].filter(Boolean).join(', ');
  const kinds = [store.category, ...(store.additionalCategories ?? [])].filter(Boolean);
  if (kinds.length) facts.categories = kinds.join(', ');
  if (store.description) facts.owner = store.description;
  if (store.rating && store.reviewCount) facts.rating = `${store.rating} out of 5 from ${store.reviewCount} ratings`;
  Object.entries(store.reviewTopics ?? {}).sort((a, b) => b[1] - a[1]).forEach(([topic, count], i) => {
    facts[`topic${i + 1}`] = `${count} reviews mention "${topic}"`;
  });
  Object.entries(store.attributes ?? {}).filter(([group]) => group !== 'accessibility').flatMap(([, names]) => names)
    .forEach((name, i) => { facts[`feature${i + 1}`] = words(name); });
  return facts;
}

const NUMBER = /\d[\d,.]*\d|\d/g;
const numbers = (text: string) => (text.match(NUMBER) ?? []).map(value => value.replace(/,/g, ''));
const HYPE = /\b(treasure|hidden gem|must[- ]visit|unbeatable|nestled|haven|paradise|perfect|ultimate|vibrant|boasts?)\b/i;
const HOURS = /\b(\d{1,2}(:\d\d)?\s*(a\.?m|p\.?m)|open (daily|every day|until|from)|24\/7|(mon|tues|wednes|thurs|fri|satur|sun)days?)\b/i;

/** Reasons to reject what the model wrote. Empty means it can be shown. */
export function enrichmentProblems(text: Enrichment, facts: Record<string, string>): string[] {
  const problems: string[] = [];
  const all = Object.values(facts).join(' ');
  const known = new Set(numbers(all));
  const lines = [text.summary, text.searchDescription, ...text.bestFor.map(x => x.label), ...text.goodToKnow.map(x => x.tip)];
  for (const line of lines) {
    for (const value of numbers(line)) if (!known.has(value)) problems.push(`"${value}" is not in the facts: ${line}`);
    if (HYPE.test(line)) problems.push(`Sales language: ${line}`);
    if (HOURS.test(line)) problems.push(`States hours, which go stale: ${line}`);
  }
  for (const item of [...text.bestFor, ...text.goodToKnow]) {
    const line = 'tip' in item ? item.tip : item.label;
    if (!item.facts.length) problems.push(`No fact given for: ${line}`);
    for (const id of item.facts) if (!(id in facts)) problems.push(`Unknown fact "${id}" for: ${line}`);
  }
  if (text.bestFor.length > 4 || text.goodToKnow.length > 4) problems.push('Too many points.');
  const count = text.summary.trim().split(/\s+/).length;
  if (count < 20 || count > 80) problems.push(`Summary is ${count} words.`);
  if (text.searchDescription.length > 170) problems.push(`Search description is ${text.searchDescription.length} characters.`);
  return problems;
}

/** Enough for the model to say something useful. Below this the page shows the plain facts. */
export function worthEnriching(store: ListedStore): boolean {
  return store.status !== 'closed_forever' && parseHours(store.openingHours) !== null
    && (!!store.description || Object.keys(store.reviewTopics ?? {}).length >= 3);
}
