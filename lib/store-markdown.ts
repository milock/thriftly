import words from '@/messages/thrift/en.json';
import {getBrand, storeBrandId} from '@/lib/brands';
import {directionsUrl, formatDistance, formatPhone, safeWebsiteUrl} from '@/lib/format';
import {formatDayHours, parseHours} from '@/lib/hours';
import {storeDetail} from '@/lib/locate';
import {googleReviewsUrl, yelpUrl} from '@/lib/review-profiles';
import {scoreRows, shownScore} from '@/lib/score-view';
import {SITE_URL} from '@/lib/seo';
import {areaPlace} from '@/lib/store-name';
import {starCounts, topTopics, visitFacts} from '@/lib/store-facts';
import {hasStorePage, storeLabel, storeSlug} from '@/lib/store-link';
import {MIN_RATINGS} from '@/lib/store-score';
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

export function storeMarkdown(store: ScoredStore, nearby: ScoredStore[]): string {
  const label = storeLabel(store), gone = store.closure === 'permanent', detail = storeDetail(store.id);
  const brandId = storeBrandId(store), brand = brandId ? getBrand(brandId) : undefined;
  const address = [store.street, store.locality, [store.region, store.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const website = safeWebsiteUrl(store.website), text = gone ? undefined : detail.text;
  const total = shownScore(store.score), stars = starCounts(detail), topics = topTopics(detail), {access, plan} = visitFacts(detail);
  return page([
    `# ${plain([label, store.street, store.locality].filter(Boolean).join(', '))}`,
    store.closure && `**This store is ${gone ? 'permanently' : 'temporarily'} closed.**`,
    store.unlisted && `**${words.unlisted}**`,
    text && plain(text.summary),
    [
      `- Address: ${plain(address)}`,
      store.neighborhood && `- Neighborhood: ${plain(areaPlace(store.neighborhood, store.locality ?? ''))}`,
      brand ? `- Chain: ${plain(brand.name)}` : store.local && '- Local shop, not part of a chain',
      store.category && `- Type: ${plain(store.category)}`,
      !gone && store.phone && `- Phone: ${formatPhone(store.phone)}`,
      !gone && website && `- Website: ${website}`,
      !store.closure && `- Directions: ${directionsUrl(store)}`,
      `- Location: ${store.location.lat}, ${store.location.lon}`,
      `- Web page: ${SITE_URL}/stores/${storeSlug(store)}`,
      detail.sourceUpdatedAt && `- Last checked: ${detail.sourceUpdatedAt.slice(0, 10)}`,
    ].filter(Boolean).join('\n'),
    !store.closure && section('Opening hours', hoursLines(store.openingHours, store.holidays)),
    !gone && section('Good to know', [
      ...text?.goodToKnow.map(item => `- ${plain(item.tip)}`) ?? [],
      ...access.map(key => `- ${words[`access_${key}`]}`), ...plan.map(key => `- ${words[`plan_${key}`]}`),
    ]),
    !gone && total !== null && section('Thrift score', [
      `${total} out of 100. How it works: ${SITE_URL}/how-we-score\n`,
      ...scoreRows(store.score).map(({key, points, most, known}) => `- ${words[`part_${key}`]}: ${points} of ${most}${known ? '' : ' (not known, counted as average)'}`),
    ]),
    !gone && !!store.rating && (store.reviewCount ?? 0) >= MIN_RATINGS && section('Reviews', [
      text?.reviews && `${plain(text.reviews)}\n`,
      detail.ratedOn ? `- All reviews: ${store.rating.toFixed(1)} out of 5 from ${count(store.reviewCount!, 'review')}` : '',
      `- Google: ${(detail.ratedOn?.google.rating ?? store.rating).toFixed(1)} out of 5 from ${count(detail.ratedOn?.google.count ?? store.reviewCount!, 'review')}`,
      detail.ratedOn && `- Yelp: ${detail.ratedOn.yelp.rating.toFixed(1)} out of 5 from ${count(detail.ratedOn.yelp.count, 'review')}`,
      store.googlePlaceId && `- Read them: ${googleReviewsUrl(store.googlePlaceId)}`,
      detail.ratedOn && `- Find it on Yelp: ${yelpUrl(store)}`,
      stars.length > 0 && `- Stars given: ${stars.map(([star, value]) => `${count(star, 'star')} ${value.toLocaleString('en-US')}`).join(', ')}`,
      topics.length > 0 && `- What shoppers mention: ${topics.map(([topic, value]) => `${plain(topic)} (${value})`).join(', ')}`,
    ].filter((line): line is string => typeof line === 'string' && line !== '')),
    section('Thrift stores nearby', nearby.map(other => {
      const name = plain([storeLabel(other), other.street, other.locality].filter(Boolean).join(', '));
      return `- ${hasStorePage(other) ? `[${name}](${SITE_URL}/stores/${storeSlug(other)}.md)` : name}, ${formatDistance(other.distanceMiles)} away${other.local ? ', local shop' : ''}`;
    })),
    text && 'AI wrote the descriptions on this page from the store’s Google listing.',
  ]);
}

/** The page at `path` stays the one to show in search results, so this copy points at it. A page kept out of them keeps its copy out too. */
export function markdownResponse(body: string, path: string, index = true): Response {
  return new Response(body, {headers: {...(index ? {} : {'X-Robots-Tag': 'noindex'}), 'Content-Type': 'text/markdown; charset=utf-8', Link: `<${SITE_URL}${path}>; rel="canonical"`, Vary: 'Accept'}});
}
