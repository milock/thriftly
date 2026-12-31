/** Decides what the daily Google index check looks at, and what it reports (scripts/check-search-index.ts). */

export type PageStatus = {checkedAt: string; indexed: boolean; state: string; crawledAt?: string; link?: string; suggestedAt?: string};
export type DayLog = {date: string; pages: number; checked: number; known: number; indexed: number; newlyIndexed: number; dropped: number};
export type IndexState = {pages: Record<string, PageStatus>; days: DayLog[]};

/** Google allows 2,000 checks a day for each site. */
export const DAILY_CHECKS = 2_000;
const INDEXED_RECHECK_DAYS = 30, SUGGEST_AGAIN_DAYS = 30;
const LANGUAGE = /^\/(es|zh-Hans|zh-Hant|tl|vi|ar)(\/|$)/;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** Lower comes first: home, lists, states, cities, stores, then translations. */
export function rank(url: string): number {
  const path = new URL(url).pathname;
  if (LANGUAGE.test(path)) return 6;
  if (path === '/') return 0;
  if (path.startsWith('/stores/')) return 4;
  if (path.includes('/state/')) return 2;
  return path.split('/').length > 2 ? 3 : 1;
}

/** New pages first, then the ones Google lacked, oldest check first. Indexed pages wait 30 days. */
export function pagesToCheck(urls: string[], state: IndexState, now: string, limit = DAILY_CHECKS): string[] {
  const group = (url: string) => { const page = state.pages[url]; return !page ? 0 : !page.indexed ? 1 : 2; };
  return urls
    .filter(url => { const page = state.pages[url]; return !page?.indexed || daysBetween(page.checkedAt, now) >= INDEXED_RECHECK_DAYS; })
    .sort((a, b) => group(a) - group(b)
      || (group(a) ? state.pages[a].checkedAt.localeCompare(state.pages[b].checkedAt) : 0) || rank(a) - rank(b))
    .slice(0, limit);
}

/** The pages most worth a click on "Request indexing" today. Each is offered once in 30 days. */
export function pagesToRequest(urls: string[], state: IndexState, now: string, limit = 10): string[] {
  return urls.filter(url => {
    const page = state.pages[url];
    return page && !page.indexed && rank(url) < 6 && !(page.suggestedAt && daysBetween(page.suggestedAt, now) < SUGGEST_AGAIN_DAYS);
  }).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}

export function dayLog(urls: string[], before: IndexState['pages'], after: IndexState['pages'], checked: string[], now: string): DayLog {
  const known = urls.filter(url => after[url]);
  return {
    date: now.slice(0, 10), pages: urls.length, checked: checked.length, known: known.length,
    indexed: known.filter(url => after[url].indexed).length,
    newlyIndexed: checked.filter(url => after[url]?.indexed && !before[url]?.indexed).length,
    dropped: checked.filter(url => before[url]?.indexed && !after[url]?.indexed).length,
  };
}

export function report(urls: string[], state: IndexState, requests: string[]): string {
  const today = state.days.at(-1)!, n = (value: number) => value.toLocaleString('en-US');
  const reasons = new Map<string, number>();
  for (const url of urls) { const page = state.pages[url]; if (page && !page.indexed) reasons.set(page.state, (reasons.get(page.state) ?? 0) + 1); }
  return [
    `# Google index check, ${today.date}`,
    today.indexed === today.pages ? '**Every page is in Google.**' : `**${n(today.indexed)} of ${n(today.pages)} pages are in Google.** ${n(today.pages - today.known)} have not been checked yet.`,
    requests.length ? `## Request these today\n\nOpen each link and press "Request indexing".\n\n${requests.map(url => `1. [${new URL(url).pathname}](${state.pages[url].link ?? 'https://search.google.com/search-console'})`).join('\n')}` : '',
    reasons.size ? `## Why pages are missing\n\n| Google says | Pages |\n|---|--:|\n${[...reasons].sort((a, b) => b[1] - a[1]).map(([reason, count]) => `| ${reason} | ${n(count)} |`).join('\n')}` : '',
    `## Log\n\n| Date | Pages | Checked | In Google | New | Dropped |\n|---|--:|--:|--:|--:|--:|\n${[...state.days].reverse().map(day => `| ${day.date} | ${n(day.pages)} | ${n(day.checked)} | ${n(day.indexed)} | ${n(day.newlyIndexed)} | ${n(day.dropped)} |`).join('\n')}`,
  ].filter(Boolean).join('\n\n') + '\n';
}
