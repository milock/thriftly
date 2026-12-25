/**
 * Turns opening hours published by OpenStreetMap or an operator into the small
 * `opening_hours` subset that lib/hours.ts renders ("Mo-Sa 09:00-21:00; Su 10:00-18:00").
 *
 * Wrong hours cost a shopper a trip, so anything not fully understood returns
 * undefined and the site keeps showing no hours for that store.
 */
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
type Times = [number, number][];
type WeekTimes = Map<number, Times>;

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Canonical text for a week, or undefined when it is not a believable shop week. */
function serialize(week: WeekTimes): string | undefined {
  const open = [...week].filter(([, times]) => times.length);
  if (open.length < 4) return undefined;
  for (const [, times] of open) {
    const total = times.reduce((sum, [start, end]) => sum + end - start, 0);
    if (total < 120 || total > 960) return undefined;
  }
  const text = (day: number) => (week.get(day) ?? []).map(([start, end]) => `${clock(start)}-${clock(end)}`).join(',');
  const rules: string[] = [];
  for (let day = 0; day < 7;) {
    const hours = text(day);
    let last = day;
    while (last < 6 && text(last + 1) === hours) last++;
    if (hours) rules.push(`${DAYS[day]}${last > day ? `-${DAYS[last]}` : ''} ${hours}`);
    day = last + 1;
  }
  return rules.join('; ');
}

function dayRange(from: number, to: number): number[] {
  const days = [from];
  for (let day = from; day !== to;) { day = (day + 1) % 7; days.push(day); }
  return days;
}

const MONTH_RULE = /^(?:PH|SH|easter|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/;
const DAY = '(?:Mo|Tu|We|Th|Fr|Sa|Su)';
const DAY_LIST = new RegExp(`^${DAY}(?:-${DAY})?(?:,${DAY}(?:-${DAY})?)*$`);

/** Strict reader for OpenStreetMap opening_hours. Later rules replace earlier days, as OSM defines. */
export function normalizeOsmHours(spec: string | undefined): string | undefined {
  if (!spec) return undefined;
  const week: WeekTimes = new Map();
  // "Mo-Fr 09:00-20:00, Sa 09:00-18:00" uses a comma where a semicolon is usual.
  const rules = spec.trim().replace(new RegExp(`(\\d{2}:\\d{2})\\s*,\\s*(?=(?:${DAY}|PH)\\b)`, 'g'), '$1; ').split(';');
  for (const raw of rules) {
    const rule = raw.trim();
    if (!rule) continue;
    if (MONTH_RULE.test(rule)) {
      // A closed holiday does not change the ordinary week. Seasonal hours do.
      if (/\b(?:off|closed)$/.test(rule) || /^PH\b/.test(rule)) continue;
      return undefined;
    }
    const match = rule.match(/^(?:([A-Za-z,\s-]+?)\s+)?((?:\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}(?:\s*,\s*)?)+|off|closed)$/);
    if (!match) return undefined;
    const list = (match[1] ?? 'Mo-Su').replace(/\s+/g, '').replace(/,(?:PH|SH)\b|\b(?:PH|SH),/g, '');
    if (!DAY_LIST.test(list)) return undefined;
    const days = list.split(',').flatMap(part => {
      const [from, to = from] = part.split('-').map(day => DAYS.indexOf(day as typeof DAYS[number]));
      return dayRange(from, to);
    });
    const times: Times = [];
    if (!/^(?:off|closed)$/.test(match[2])) for (const span of match[2].split(',')) {
      if (!span.trim()) return undefined;
      const [h1, m1, h2, m2] = span.match(/\d+/g)!.map(Number);
      const start = h1 * 60 + m1, end = h2 * 60 + m2;
      if (m1 > 59 || m2 > 59 || end > 1440 || end <= start) return undefined;
      times.push([start, end]);
    }
    for (const day of days) week.set(day, times);
  }
  return serialize(week);
}

const DAY_WORD = '(?:mon(?:day)?|tues?(?:day)?|wed(?:nesday)?|thu(?:rs?)?(?:day)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)s?';
const DAY_PART = `${DAY_WORD}(?:\\s*-\\s*${DAY_WORD})?`;
const DAY_WORDS = `${DAY_PART}(?:\\s*(?:,|&|and)\\s*(?:&\\s*)?${DAY_PART})*`;
const TIME = '\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)';
const SPAN = `${TIME}\\s*-\\s*${TIME}`;
const DAYS_FIRST = new RegExp(`^(${DAY_WORDS})\\s*[:-]?\\s*(${SPAN})$`);
const TIMES_FIRST = new RegExp(`^(${SPAN})\\s*[:-]?\\s*(${DAY_WORDS})$`);
const CLOSED = new RegExp(`^(?:closed\\s*(?:on\\s+)?(${DAY_WORDS})|(${DAY_WORDS})\\s*[:-]?\\s*closed)$`);
const DAY_START = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'];

function wordDays(text: string): number[] {
  return text.split(/,|&|\band\b/).map(part => part.trim()).filter(Boolean).flatMap(part => {
    const [from, to = from] = part.split('-').map(day => DAY_START.indexOf(day.trim().slice(0, 2)));
    return dayRange(from, to);
  });
}
function minutes(text: string): number {
  const [, hour, minute = '0', half] = text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/)!;
  return Number(hour) < 1 || Number(hour) > 12 || Number(minute) > 59 ? NaN : (Number(hour) % 12 + (half === 'pm' ? 12 : 0)) * 60 + Number(minute);
}

/**
 * Store hours from the Salvation Army locator's free text, for example
 * "Store & Donation Hours: Mon-Sat 9am-8pm | Sunday 10am-6pm". Every clause has
 * to name its days and both am/pm, and donation-only hours are never used.
 */
export function parseStoreHoursText(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let text = value.toLowerCase().replace(/[–—]/g, '-').replace(/\b([ap])\.\s?m\.?/g, '$1m').replace(/\s+/g, ' ').trim();
  text = text.replace(/^store (?:&|and) donation hours\s*:?\s*/, '').replace(/^store hours\s*:?\s*/, '');
  text = text.replace(/[|;*.,\s]*\bdonation (?:center )?hours\b.*$/, '');
  if (/donat|drop|call|temporar/.test(text)) return undefined;
  text = text.replace(new RegExp(`(${DAY_WORD}) (?:to|thru|through) (?=${DAY_WORD})`, 'g'), '$1-')
    .replace(new RegExp(`(${TIME}) to (?=${TIME})`, 'g'), '$1-')
    // "... 6pm. Closed Sunday" and "... 5:30pm Saturday 9am-4pm" start a new clause.
    .replace(/((?:am|pm)|day|sat|fri)[.,]?\s+(?=closed)/g, '$1; ')
    .replace(new RegExp(`(${SPAN})\\s*,?\\s+(?=${DAY_WORDS}\\s*[:-]?\\s*\\d)`, 'g'), '$1; ');
  const week: WeekTimes = new Map();
  for (const raw of text.split(/[|;]/)) {
    const clause = raw.trim().replace(/[.,]$/, '');
    if (!clause) continue;
    const closed = clause.match(CLOSED);
    const first = clause.match(DAYS_FIRST), last = clause.match(TIMES_FIRST);
    if (!closed && !first && !last) return undefined;
    const days = wordDays(closed ? closed[1] ?? closed[2] : first ? first[1] : last![2]);
    let times: Times = [];
    if (!closed) {
      const [start, end] = (first ? first[2] : last![1]).split('-').map(part => minutes(part.trim()));
      if (!(end > start)) return undefined;
      times = [[start, end]];
    }
    for (const day of days) {
      if (week.has(day)) return undefined; // Two different answers for one day.
      week.set(day, times);
    }
  }
  return serialize(week);
}
