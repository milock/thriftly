import {getBrand, storeBrandId} from '@/lib/brands';
import {holidayDays} from '@/lib/enriched-store';
import type {Example} from '@/lib/example-stores';
import {directionsUrl, formatCurrency, formatDistance, formatPhone, safeWebsiteUrl} from '@/lib/format';
import {formatDayHours, parseHours} from '@/lib/hours';
import {closure, fullAddress, shortName} from '@/lib/listed-store';
import {tidyPlace} from '@/lib/page-words';
import {combinedRating, googleReviewsUrl, type ReviewProfile} from '@/lib/review-profiles';
import {hasNeighborhoodBaseline} from '@/lib/scoring';
import {SITE_URL} from '@/lib/seo';
import {hasStorePage, storeLabel, storeSlug} from '@/lib/store-link';
import type {ScoredStore} from '@/lib/types';

// The store page as plain Markdown, for AI tools. It states only what the page itself shows.

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Listing text is written by strangers. It must stay one line of plain words. */
const plain = (value: string) => value.replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>#|]/g, '\\$&');
const count = (value: number, word: string) => `${value.toLocaleString('en-US')} ${word}${value === 1 ? '' : 's'}`;
const section = (title: string, lines: string[]) => lines.length ? `## ${title}\n\n${lines.join('\n')}` : '';
const page = (blocks: (string | false | null | undefined)[]) => `${blocks.filter(Boolean).join('\n\n')}\n`;

function hoursLines(spec: string | undefined, holidays: number[] = []): string[] {
  const week = parseHours(spec);
  if (!week) return [];
  return [...week.map((day, i) => `- ${DAYS[i]}: ${holidays.includes(i) ? 'not known, the last check fell on a holiday' : formatDayHours(day)}`), '\nThese are the usual hours for a week. They can differ on holidays.'];
}

/** A page of the stores the site lists today. */
export function storeMarkdown(store: ScoredStore, nearby: ScoredStore[]): string {
  const label = storeLabel(store), gone = store.closure === 'permanent';
  const brandId = storeBrandId(store), brand = brandId ? getBrand(brandId) : undefined;
  const street = tidyPlace(store.street), locality = tidyPlace(store.locality), address = [street, locality, [store.region, store.sourceTags?.['addr:postcode']].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const website = safeWebsiteUrl(store.website), {factors} = store.score;
  return page([
    `# ${plain([label, street, locality].filter(Boolean).join(', '))}`,
    store.closure && `**This store is ${gone ? 'permanently' : 'temporarily'} closed.**`,
    [
      `- Address: ${plain(address)}`,
      brand && `- Chain: ${plain(brand.name)}`,
      !gone && store.phone && `- Phone: ${formatPhone(store.phone)}`,
      !gone && website && `- Website: ${website}`,
      !store.closure && `- Directions: ${directionsUrl(store)}`,
      `- Location: ${store.location.lat}, ${store.location.lon}`,
      `- Web page: ${SITE_URL}/stores/${storeSlug(store)}`,
    ].filter(Boolean).join('\n'),
    !store.closure && section('Opening hours', hoursLines(store.openingHours)),
    !store.closure && hasNeighborhoodBaseline(store.score) && section('Neighborhood', [
      `- Median household income: ${formatCurrency(factors.medianHouseholdIncome.value)}`,
      `- Median home value: ${formatCurrency(factors.medianHomeValue.value)}`,
    ]),
    section('Thrift stores nearby', nearby.map(other => {
      const text = plain([storeLabel(other), tidyPlace(other.street), tidyPlace(other.locality)].filter(Boolean).join(', '));
      return `- ${hasStorePage(other) ? `[${text}](${SITE_URL}/stores/${storeSlug(other)}.md)` : text}${other.distanceMiles === undefined ? '' : `, ${formatDistance(other.distanceMiles)} away`}`;
    })),
  ]);
}

/** A page of the new listings database. */
export function listedStoreMarkdown({store, local, timezone, text, reviewProfiles, nearby}: Example, url: string): string {
  const closed = closure(store), gone = closed === 'for good';
  const website = safeWebsiteUrl(store.website);
  const profiles: ReviewProfile[] = reviewProfiles ?? (store.placeId && store.rating && store.reviewCount ? [{site: 'Google', url: googleReviewsUrl(store.placeId), rating: store.rating, count: store.reviewCount, checkedAt: store.sourceUpdatedAt?.slice(0, 10) ?? ''}] : []);
  const overall = combinedRating(profiles);
  const topics = Object.entries(store.reviewTopics ?? {}).filter(([, value]) => value >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const stars = Object.entries(store.ratingDistribution ?? {}), total = stars.reduce((sum, [, value]) => sum + value, 0);
  return page([
    `# ${plain([shortName(store), store.city].filter(Boolean).join(', '))}`,
    closed && `**This store is ${gone ? 'permanently' : 'temporarily'} closed.**`,
    !gone && text && plain(text.summary),
    [
      `- Address: ${plain(fullAddress(store))}`,
      store.category && `- Type: ${plain(store.category)}${local ? ', independent local shop' : ''}`,
      !gone && store.phone && `- Phone: ${formatPhone(store.phone)}`,
      !gone && website && `- Website: ${website}`,
      !closed && `- Directions: ${directionsUrl({location: store.location, address: store.address, googlePlaceId: store.placeId})}`,
      `- Location: ${store.location.lat}, ${store.location.lon}`,
      `- Web page: ${url}`,
      store.sourceUpdatedAt && `- Last checked: ${store.sourceUpdatedAt.slice(0, 10)}`,
    ].filter(Boolean).join('\n'),
    !closed && section('Opening hours', hoursLines(store.openingHours, holidayDays(store.sourceUpdatedAt, timezone, store.openingHours))),
    !gone && section('Good to know', text?.goodToKnow.map(item => `- ${plain(item.tip)}`) ?? []),
    !gone && !!overall && section('Reviews', [
      text?.reviews && `${plain(text.reviews)}\n`,
      overall.count >= 5 && `- Overall: ${overall.rating.toFixed(1)} out of 5 from ${count(overall.count, 'review')}`,
      ...profiles.map(({site, url: link, rating, count: reviews}) => `- [${site}](${link})${rating && reviews ? `: ${rating.toFixed(1)} from ${count(reviews, 'review')}` : ''}`),
      total >= 5 && `- Stars given on Google: ${stars.sort(([a], [b]) => Number(b) - Number(a)).map(([star, value]) => `${count(Number(star), 'star')} ${value.toLocaleString('en-US')}`).join(', ')}`,
      topics.length > 0 && `- Subjects in Google reviews: ${topics.map(([topic, value]) => `${plain(topic)} (${value})`).join(', ')}`,
    ].filter(line => typeof line === 'string')),
    section('Thrift stores nearby', nearby.map(other => `- ${plain([shortName(other), other.street].filter(Boolean).join(', '))}, ${formatDistance(other.miles)} away${other.local ? ', local shop' : ''}`)),
    text && !gone && 'AI wrote the descriptions on this page from the store’s Google listing.',
  ]);
}

/** The page at `path` stays the one to show in search results, so this copy points at it. A page kept out of them keeps its copy out too. */
export function markdownResponse(body: string, path: string, index = true): Response {
  return new Response(body, {headers: {...(index ? {} : {'X-Robots-Tag': 'noindex'}), 'Content-Type': 'text/markdown; charset=utf-8', Link: `<${SITE_URL}${path}>; rel="canonical"`, Vary: 'Accept'}});
}
