import ledger from '@/lib/page-dates.json';

/**
 * When the stores behind a page last changed. Search engines use a page's date only while it
 * proves true, so each date is kept with a fingerprint of the content it belongs to
 * (`pageFingerprints` in lib/indexnow.ts). A page whose content has moved on since the list
 * was written gets no date, never a wrong one.
 */
export type PageDates = Record<string, readonly [fingerprint: string, date: string]>;

/** Pages of a kind cannot be older than the day we first published or rewrote that kind. */
const PUBLISHED: Record<string, string> = {'/stores/': '2026-12-30'};

/** The list after a data change: today for new and changed pages, the old date for the rest. */
export function nextPageDates(before: PageDates, fingerprints: Record<string, string>, today: string): PageDates {
  return Object.fromEntries(Object.keys(fingerprints).sort().map(path => {
    const known = before[path];
    return [path, [fingerprints[path], known?.[0] === fingerprints[path] ? known[1] : today]];
  }));
}

/** One page per line, so a data change shows as a short diff. */
export function serializePageDates(dates: PageDates): string {
  return `{\n${Object.entries(dates).map(([path, value]) => `${JSON.stringify(path)}: ${JSON.stringify(value)}`).join(',\n')}\n}\n`;
}

/** Undefined when the date is not known for the content as it is now. */
export function pageDate(path: string, fingerprints: Record<string, string>, dates = ledger as unknown as PageDates): string | undefined {
  const known = dates[path];
  if (!known || known[0] !== fingerprints[path]) return undefined;
  const published = Object.entries(PUBLISHED).find(([kind]) => path.startsWith(kind))?.[1] ?? '';
  return known[1] > published ? known[1] : published;
}
