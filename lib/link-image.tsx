import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {ReactNode} from 'react';
import {ImageResponse} from 'next/og';
import {isLocale, type Locale} from '@/i18n/routing';
import {position, weekScale} from '@/lib/store-day';
import {COUNTRY, dotPath, fitFrame, projectCountry, spread, thin, type Point} from '@/lib/dot-map';
import {clockTime, parseHours, type Week} from '@/lib/hours';
import {allBundledStores} from '@/lib/locate';
import {metaTranslator, streetOnly} from '@/lib/page-words';
import {tidyPlace} from '@/lib/store-name';
import type {SitePage} from '@/lib/site-page';
import {storeBrandId} from '@/lib/brands';
import {storeLabel} from '@/lib/store-link';
import {leading, lineWidth, oneLine, readFace, setParts, tracking, type Face, type Part} from '@/lib/text-lines';
import type {LatLng, ScoredStore} from '@/lib/types';

/**
 * The picture a shared link shows, drawn from our own list: a store's week, or the stores of
 * a city, a state or the country as dots. Nothing in it is green, because it cannot know
 * whether a store is open when somebody sees it.
 */
export const LINK_IMAGE = {width: 1200, height: 630} as const;

// globals.css tokens, light theme. The renderer reads no CSS variables and no oklch.
const PAPER = '#fafafa', INK = '#18181b', QUIET = '#63636b', TRACK = '#e6e6e9', DOT = '#c9c9ce', RING = '#dcdce0';
const PAD = 64;
/** What is left above the mark and a clear gap. */
export const WORDS_HEIGHT = LINK_IMAGE.height - PAD * 2 - 44 - 40;

// Each path is written out in full. The build reads them here to ship the files with the route.
const FONT_FILES = {
  latin: () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/latin.ttf')),
  ar: () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/arabic.ttf')),
  'zh-Hans': () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/chinese-simplified.ttf')),
  'zh-Hant': () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/chinese-traditional.ttf')),
};
const fonts = new Map<string, {data: Buffer; face: Face}>();
/** Geist with the letters of the language's own words added (lib/link-image-fonts/README.txt). */
export function linkImageFont(locale: Locale): {data: Buffer; face: Face} {
  const name = locale === 'ar' || locale === 'zh-Hans' || locale === 'zh-Hant' ? locale : 'latin', known = fonts.get(name);
  if (known) return known;
  const data = FONT_FILES[name](), font = {data, face: readFace(data)};
  fonts.set(name, font);
  return font;
}

/** One line in a box of its true width, so the edge of a line that runs from the right is straight. */
function Line({face, children, size, color = INK, tight = false}: {face: Face; children: string; size: number; color?: string; tight?: boolean}) {
  return <div style={{display: 'flex', flexShrink: 0, whiteSpace: 'nowrap', width: Math.ceil(lineWidth(face, children, tight) * size), height: Math.round(size * leading(children, tight)), fontSize: size, color, lineHeight: leading(children, tight), letterSpacing: tracking(children, tight) * size}}>{children}</div>;
}

/** A brand's name is not broken, except after a slash. */
const unbroken = (name: string) => name.replace(/(?<!\/) /g, '\u00a0');

/** The part that changes from page to page is ink, the sentence around it is quiet. */
function heading(text: string, name: string): Part[] {
  const [before = '', after = ''] = text.split('\u0001').map(part => part.trim());
  const around = {most: 56, least: 46, wrapped: 54, color: QUIET, tight: true, space: 6};
  return [...(before ? [{text: before, ...around}] : []), {text: name, most: 92, least: 72, wrapped: 82, tight: true, space: 6}, ...(after ? [{text: after, ...around}] : [])];
}

/** app/icon.svg. */
function Pin({size, corner = 8}: {size: number; corner?: number}) {
  return <svg width={size} height={size} viewBox="0 0 32 32"><rect width="32" height="32" rx={corner} fill={INK}/><path d="M16 7c-3.314 0-6 2.6-6 5.8 0 4.05 4.78 9.2 5.55 10.01a.62.62 0 0 0 .9 0C17.22 22 22 16.85 22 12.8 22 9.6 19.314 7 16 7Z" fill="#fff"/><circle cx="16" cy="12.7" r="2.1" fill={INK}/></svg>;
}

function Mark({face}: {face: Face}) {
  return <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
    <Pin size={44}/>
    <Line face={face} size={34}>Thriftly</Line>
  </div>;
}

/** Square to the edge: search results and phones cut their own corners. */
export function logoImage(): ImageResponse {
  return new ImageResponse(<div style={{display: 'flex'}}><Pin size={512} corner={0}/></div>, {width: 512, height: 512});
}

/** Words on the reading side, the picture on the other, bleeding off the edge. */
function Frame({face, rtl, words, picture, column}: {face: Face; rtl: boolean; words: Part[]; picture: ReactNode; column: number}) {
  const side = rtl ? 'flex-end' : 'flex-start';
  return <div style={{display: 'flex', width: '100%', height: '100%', background: PAPER, color: INK, fontFamily: 'Preview', fontWeight: 600, position: 'relative'}}>
    {picture}
    <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: side, position: 'absolute', top: PAD, bottom: PAD, width: column, ...(rtl ? {right: PAD} : {left: PAD})}}>
      <div style={{display: 'flex', flexDirection: 'column', alignItems: side}}>
        {setParts(face, words, column, WORDS_HEIGHT).map(({lines, size, color, tight, space}, i) => <div key={i} style={{display: 'flex', flexDirection: 'column', flexShrink: 0, alignItems: side, marginTop: i ? space : 0}}>
          {lines.map((line, n) => <Line key={n} face={face} size={size} color={color} tight={tight}>{line}</Line>)}
        </div>)}
      </div>
      <Mark face={face}/>
    </div>
  </div>;
}

type Box = {left: number; top: number; width: number; height: number};
const dots = (points: readonly Point[], size: number, color: string) => points.length ? <path d={dotPath(points)} stroke={color} strokeWidth={size} strokeLinecap="round" fill="none"/> : null;

const countryDots = new Map<string, Point[]>();
/** Finding room for a few thousand dots takes about a second, and each language draws the same ones. */
function place(stores: readonly ScoredStore[]): Point[] {
  const key = `${stores.length} ${stores[0]?.id} ${stores.at(-1)?.id}`, known = countryDots.get(key);
  if (known) return known;
  const points = spread(thin(stores.flatMap(store => { const at = projectCountry(store.location); return at ? [at] : []; }), 9), 9, {...COUNTRY, margin: 8}, {reach: 14});
  countryDots.set(key, points);
  return points;
}

/** The country, with the page's own stores in ink over all the others. */
function countryPicture(stores: readonly ScoredStore[], box: Box): ReactNode {
  const mine = new Set(stores.map(store => store.id));
  const others = allBundledStores().filter(store => !mine.has(store.id));
  return <svg width={box.width} height={box.height} viewBox={`0 0 ${COUNTRY.width} ${COUNTRY.height}`} style={{position: 'absolute', left: box.left, top: box.top}}>
    {dots(place(others), 11, DOT)}{dots(place(stores), stores.length > 600 ? 12 : stores.length > 3 ? 17 : 38, INK)}
  </svg>;
}

/**
 * The ground around the page's stores. Everything else on our list is drawn too, faintly,
 * so a state or a city has the shape of its region and not a hard edge.
 */
function areaPicture(stores: readonly ScoredStore[], box: Box, {center, radius, around = stores.map(store => store.location)}: {center?: LatLng; radius?: number; around?: readonly LatLng[]} = {}): ReactNode {
  const aspect = box.width / box.height, frame = fitFrame(around, {aspect, padding: 0.09, minMiles: 8});
  const at = (point: LatLng): Point => { const [x, y] = frame.place(point); return [x / 100 * box.width, y / 100 * box.height]; };
  const mine = new Set(stores.map(store => store.id)), size = stores.length > 50 ? 13 : stores.length > 26 ? 18 : 24;
  // Dots may run off the outer edges of the picture, not into the words beside it.
  const inside = ([x, y]: Point) => y > -10 && y < box.height + 10 && (box.left ? x > size && x < box.width + 10 : x > -10 && x < box.width - size);
  const others = allBundledStores().filter(store => !mine.has(store.id)).map(store => at(store.location)).filter(inside);
  const mile = box.width / frame.milesAcross, middle = center && at(center);
  return <svg width={box.width} height={box.height} viewBox={`0 0 ${box.width} ${box.height}`} style={{position: 'absolute', left: box.left, top: box.top}}>
    {middle && radius && [1 / 3, 2 / 3, 1].map(part => <circle key={part} cx={middle[0]} cy={middle[1]} r={radius * part * mile} fill="none" stroke={RING} strokeWidth={part === 1 ? 3 : 2}/>)}
    {dots(others, size * 0.75, DOT)}{dots(spread(stores.map(store => at(store.location)), size + 3, undefined, {reach: size * 2}), size, INK)}
  </svg>;
}

type Row = {days: string; hours: string; spans: Week[number]};
/** Days next to each other with the same hours share a row. */
function weekRows(week: Week, locale: Locale): Row[] {
  const {ui} = metaTranslator(locale), names = ui.weekdaysShort.split(' '), rows: (Row & {first: number; last: number})[] = [];
  week.forEach((spans, day) => {
    const hours = !spans.length ? ui.closedDay.charAt(0).toLocaleUpperCase(locale) + ui.closedDay.slice(1) : spans[0][0] === 0 && spans[0][1] === 1440 ? ui.allDay : spans.map(([start, end]) => `${clockTime(start, locale)}–${clockTime(end, locale)}`).join(locale === 'ar' ? '، ' : ', ');
    const last = rows.at(-1);
    if (last?.hours === hours) last.last = day; else rows.push({days: '', hours, spans, first: day, last: day});
  });
  return rows.map(({first, last, hours, spans}) => ({days: first === last ? names[first] : locale === 'ar' ? `${names[first]} – ${names[last]}` : `${names[first]}–${names[last]}`, hours, spans}));
}

function weekPicture(face: Face, week: Week, locale: Locale, rtl: boolean, width: number): ReactNode {
  const {t} = metaTranslator(locale), scale = weekScale(week), side = 56, between = 28;
  const rows = weekRows(week, locale).map(row => ({...row, days: oneLine(row.days), hours: oneLine(row.hours)})), roomy = rows.length <= 3;
  // The days and the hours share a line, and the longest pair sets the size of all of them.
  const widest = Math.max(...rows.map(row => lineWidth(face, row.days) + lineWidth(face, row.hours)));
  const text = Math.floor(Math.min(roomy ? 38 : rows.length <= 5 ? 30 : 25, (width - side * 2 - between) / widest)), bar = roomy ? 20 : 12;
  return <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: roomy ? 38 : rows.length <= 5 ? 24 : 15, position: 'absolute', top: 0, bottom: 0, width, padding: `0 ${side}px`, background: '#ffffff', ...(rtl ? {left: 0, borderRight: `2px solid ${TRACK}`} : {right: 0, borderLeft: `2px solid ${TRACK}`})}}>
    <div style={{display: 'flex', justifyContent: rtl ? 'flex-end' : 'flex-start'}}><Line face={face} size={28} color={QUIET}>{oneLine(t('share.usualHours'))}</Line></div>
    {rows.map((row, i) => <div key={i} style={{display: 'flex', flexDirection: 'column', gap: roomy ? 14 : 8}}>
      <div style={{display: 'flex', flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between'}}>
        <Line face={face} size={text}>{row.days}</Line><Line face={face} size={text} color={row.spans.length ? INK : QUIET}>{row.hours}</Line>
      </div>
      <div style={{display: 'flex', position: 'relative', height: bar, borderRadius: bar, background: TRACK}}>
        {row.spans.map(([start, end]) => { const from = position(start, scale); return <div key={start} style={{position: 'absolute', top: 0, bottom: 0, borderRadius: bar, background: INK, width: `${position(end, scale) - from}%`, ...(rtl ? {right: `${from}%`} : {left: `${from}%`})}}/>; })}
      </div>
    </div>)}
  </div>;
}

/** What the image says beside its picture, and how wide that may be. */
export function imageWords(page: SitePage, locale: Locale): {words: Part[]; column: number} {
  const {t} = metaTranslator(locale);
  if (page.kind === 'store') {
    const {store} = page, label = storeLabel(store), street = streetOnly(store.street);
    // Twenty shops share the chain's name. The street says which one this is.
    const quiet = {color: QUIET, tight: true, space: 10}, loud = {most: 76, least: 58, wrapped: 64, tight: true, space: 10};
    const names: Part[] = storeBrandId(store) && street
      ? [{text: label, most: 56, least: 44, wrapped: 48, ...quiet}, {text: street, ...loud}]
      : [{text: label, ...loud}, ...(street ? [{text: street, most: 40, least: 32, wrapped: 38, ...quiet}] : [])];
    const place = [tidyPlace(store.locality), store.region].filter(Boolean).join(',\u00a0');
    // A link to a closed shop must not read as an invitation.
    const closed: Part[] = store.closure ? [{text: t(store.closure === 'permanent' ? 'share.closedForGood' : 'share.closedForNow'), most: 40, least: 30, wrapped: 38, space: 34}] : [];
    return {words: [...names, {text: place, most: 40, least: 30, wrapped: 38, color: QUIET, space: 22}, ...closed], column: shownWeek(store) ? 500 : 480};
  }
  const count = page.stores.length;
  if (page.kind === 'city' || page.kind === 'independent' || page.kind === 'state') {
    // The state's letters stay with the last word of the city.
    const place = page.kind === 'state' ? page.state.name : `${page.city.city},\u00a0${page.city.state}`;
    const key = page.kind === 'city' ? page.town ? 'town' : page.brand ? 'cityBrand' : 'cityAll' : page.kind === 'state' && !page.brand ? 'town' : page.kind;
    return {words: [
      ...heading(t(`share.${key}`, {place: '\u0001', brand: page.kind === 'city' ? unbroken(page.brand?.name ?? '') : ''}), place),
      {text: page.kind === 'state' || (page.kind === 'city' && page.town) ? t('share.stores', {count}) : t('share.within', {count, radius: page.city.radiusMiles}), most: 38, least: 30, wrapped: 36, color: QUIET, space: 26},
    ], column: 540};
  }
  return {words: [
    page.kind === 'brand' ? {text: page.brand.name, most: 84, least: 62, wrapped: 76, tight: true} : {text: t(page.kind === 'all' ? 'share.all' : 'share.home'), most: 62, least: 52, wrapped: 60, tight: true},
    {text: t('share.country', {count}), most: 30, least: 26, wrapped: 30, color: QUIET, space: 26},
  ], column: 430};
}

const shownWeek = (store: ScoredStore) => store.closure ? null : parseHours(store.openingHours);

/** The corners of a square this many miles from a point. */
const around = ({lat, lon}: LatLng, miles: number): LatLng[] => {
  const up = miles / 69, side = up / Math.cos(lat * Math.PI / 180);
  return [{lat: lat - up, lon: lon - side}, {lat: lat + up, lon: lon + side}];
};

function pagePicture(face: Face, page: SitePage, locale: Locale, rtl: boolean): ReactNode {
  if (page.kind === 'store') {
    const {store} = page, week = shownWeek(store);
    return week ? weekPicture(face, week, locale, rtl, 580)
      : areaPicture([store], {left: rtl ? 0 : 580, top: 0, width: 620, height: 630}, {center: store.location, radius: 5, around: around(store.location, 5)});
  }
  const {stores} = page, box = {left: rtl ? 0 : 590, top: 0, width: 610, height: 630};
  if (page.kind === 'state') return stores.length > 3 ? areaPicture(stores, box) : countryPicture(stores, {...box, top: 122, height: 386});
  if (page.kind === 'city' || page.kind === 'independent') return areaPicture(stores, box, {center: page.center, radius: page.city.radiusMiles, around: around(page.center, page.city.radiusMiles)});
  return countryPicture(stores, {left: rtl ? 20 : 500, top: 97, width: 680, height: 430});
}

export function linkImage(page: SitePage, locale: string): ImageResponse {
  const language: Locale = isLocale(locale) ? locale : 'en', {data, face} = linkImageFont(language), rtl = language === 'ar';
  return new ImageResponse(<Frame face={face} rtl={rtl} {...imageWords(page, language)} picture={pagePicture(face, page, language, rtl)}/>, {...LINK_IMAGE, fonts: [{name: 'Preview', data, weight: 600}]});
}
