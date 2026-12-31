import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {ReactNode} from 'react';
import {ImageResponse} from 'next/og';
import {isLocale, type Locale} from '@/i18n/routing';
import {isArabic, shapeArabic} from '@/lib/arabic-shape';
import {position, weekScale} from '@/lib/day-bar';
import {COUNTRY, dotPath, fitFrame, projectCountry, spread, type Point} from '@/lib/dot-map';
import {clockTime, parseHours, type Week} from '@/lib/hours';
import {allBundledStores} from '@/lib/locate';
import {metaTranslator, streetOnly} from '@/lib/page-words';
import type {SitePage} from '@/lib/site-page';
import {storeBrandId} from '@/lib/brands';
import {storeLabel} from '@/lib/store-link';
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

// Each path is written out in full. The build reads them here to ship the files with the route.
const geist = () => readFileSync(join(process.cwd(), 'node_modules/geist/dist/fonts/geist-sans/Geist-SemiBold.ttf'));
/** Geist has no Arabic or Chinese. These hold only the letters of the words below (lib/link-image-fonts/README). */
const SCRIPT_FONT: Partial<Record<Locale, () => Buffer>> = {
  ar: () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/arabic.ttf')),
  'zh-Hans': () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/chinese-simplified.ttf')),
  'zh-Hant': () => readFileSync(join(process.cwd(), 'lib/link-image-fonts/chinese-traditional.ttf')),
};

/** Words that wrap. Arabic runs from the right, word by word, with each word already joined. */
function Words({children, size, color = INK, tight = false}: {children: string; size: number; color?: string; tight?: boolean}) {
  const style = {fontSize: size, color, lineHeight: tight ? 1.08 : 1.25, letterSpacing: tight ? -size * 0.03 : -size * 0.01};
  if (!isArabic(children)) return <div style={{display: 'flex', ...style}}>{children}</div>;
  return <div style={{display: 'flex', flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'baseline', columnGap: size * 0.26, ...style, letterSpacing: 0, lineHeight: 1.3}}>
    {children.split(' ').map((word, i) => <div key={i} style={{display: 'flex'}}>{shapeArabic(word)}</div>)}
  </div>;
}

/** The part that changes from page to page is ink, the sentence around it is quiet. */
function Heading({text, name, size, rtl}: {text: string; name: string; size: number; rtl: boolean}) {
  const [before = '', after = ''] = text.split('\u0001').map(part => part.trim());
  return <div style={{display: 'flex', flexDirection: 'column', gap: 6, alignItems: rtl ? 'flex-end' : 'flex-start'}}>
    {before && <Words size={56} color={QUIET} tight>{before}</Words>}
    <Words size={size} tight>{name}</Words>
    {after && <Words size={56} color={QUIET} tight>{after}</Words>}
  </div>;
}

/** As large as fits: on one line if that stays large, otherwise wrapped with its longest word on one line. */
function nameSize(name: string, column: number, most = 92): number {
  // Chinese letters are square and break anywhere, so a heading with them stays on one line sooner.
  if (/[\u4e00-\u9fff]/.test(name) && column / name.length >= 48) return Math.round(Math.min(most, column / name.length));
  const oneLine = column / (name.length * 0.56), longest = Math.max(...name.split(' ').map(word => word.length));
  if (oneLine >= 60) return Math.round(Math.min(most, oneLine));
  return Math.round(Math.max(44, Math.min(most * (name.length > 40 ? 0.62 : name.length > 24 ? 0.8 : 0.92), column / (longest * 0.58))));
}

/** app/icon.svg. */
function Pin({size, corner = 8}: {size: number; corner?: number}) {
  return <svg width={size} height={size} viewBox="0 0 32 32"><rect width="32" height="32" rx={corner} fill={INK}/><path d="M16 7c-3.314 0-6 2.6-6 5.8 0 4.05 4.78 9.2 5.55 10.01a.62.62 0 0 0 .9 0C17.22 22 22 16.85 22 12.8 22 9.6 19.314 7 16 7Z" fill="#fff"/><circle cx="16" cy="12.7" r="2.1" fill={INK}/></svg>;
}

function Mark() {
  return <div style={{display: 'flex', alignItems: 'center', gap: 14, fontSize: 34, color: INK, letterSpacing: -0.6}}>
    <Pin size={44}/>
    Thriftly
  </div>;
}

/** Square to the edge: search results and phones cut their own corners. */
export function logoImage(): ImageResponse {
  return new ImageResponse(<div style={{display: 'flex'}}><Pin size={512} corner={0}/></div>, {width: 512, height: 512});
}

/** Words on the reading side, the picture on the other, bleeding off the edge. */
function Frame({rtl, words, picture, column}: {rtl: boolean; words: ReactNode[]; picture: ReactNode; column: number}) {
  return <div style={{display: 'flex', width: '100%', height: '100%', background: PAPER, color: INK, fontFamily: 'Geist, Script', fontWeight: 600, position: 'relative', textAlign: rtl ? 'right' : 'left'}}>
    {picture}
    <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: rtl ? 'flex-end' : 'flex-start', position: 'absolute', top: PAD, bottom: PAD, width: column, ...(rtl ? {right: PAD} : {left: PAD})}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 26, width: '100%', alignItems: rtl ? 'flex-end' : 'flex-start'}}>{words.map((part, i) => <div key={i} style={{display: 'flex'}}>{part}</div>)}</div>
      <Mark/>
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
  const points = spread(stores.flatMap(store => { const at = projectCountry(store.location); return at ? [at] : []; }), 9, {...COUNTRY, margin: 8}, {reach: 14});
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
    const hours = !spans.length ? ui.closedDay.charAt(0).toLocaleUpperCase(locale) + ui.closedDay.slice(1) : spans[0][0] === 0 && spans[0][1] === 1440 ? ui.allDay : spans.map(([start, end]) => `${clockTime(start, locale)}–${clockTime(end, locale)}`).join(', ');
    const last = rows.at(-1);
    if (last?.hours === hours) last.last = day; else rows.push({days: '', hours, spans, first: day, last: day});
  });
  return rows.map(({first, last, hours, spans}) => ({days: first === last ? names[first] : locale === 'ar' ? `${names[first]} – ${names[last]}` : `${names[first]}–${names[last]}`, hours, spans}));
}

function weekPicture(week: Week, locale: Locale, rtl: boolean, width: number): ReactNode {
  const {t} = metaTranslator(locale), rows = weekRows(week, locale), scale = weekScale(week), roomy = rows.length <= 3;
  const text = roomy ? 38 : rows.length <= 5 ? 30 : 25, bar = roomy ? 20 : 12;
  return <div style={{display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: roomy ? 38 : rows.length <= 5 ? 24 : 15, position: 'absolute', top: 0, bottom: 0, width, padding: '0 56px', background: '#ffffff', ...(rtl ? {left: 0, borderRight: `2px solid ${TRACK}`} : {right: 0, borderLeft: `2px solid ${TRACK}`})}}>
    <Words size={28} color={QUIET}>{t('share.usualHours')}</Words>
    {rows.map((row, i) => <div key={i} style={{display: 'flex', flexDirection: 'column', gap: roomy ? 14 : 8}}>
      <div style={{display: 'flex', flexDirection: rtl ? 'row-reverse' : 'row', justifyContent: 'space-between', alignItems: 'baseline'}}>
        <Words size={text}>{row.days}</Words><Words size={text} color={row.spans.length ? INK : QUIET}>{row.hours}</Words>
      </div>
      <div style={{display: 'flex', position: 'relative', height: bar, borderRadius: bar, background: TRACK}}>
        {row.spans.map(([start, end]) => { const from = position(start, scale); return <div key={start} style={{position: 'absolute', top: 0, bottom: 0, borderRadius: bar, background: INK, width: `${position(end, scale) - from}%`, ...(rtl ? {right: `${from}%`} : {left: `${from}%`})}}/>; })}
      </div>
    </div>)}
  </div>;
}

function storeImage(store: ScoredStore, locale: Locale, rtl: boolean) {
  const label = storeLabel(store), chain = !!storeBrandId(store), street = streetOnly(store.street);
  const week = store.closure ? null : parseHours(store.openingHours), column = week ? 500 : 480;
  const place = [store.locality, store.region].filter(Boolean).join(', ');
  // Twenty shops share the chain's name. The street says which one this is.
  const [first, second] = chain && street ? [label, street] : [street, label];
  return <Frame rtl={rtl} column={column} words={[
    <div key="store" style={{display: 'flex', flexDirection: chain ? 'column' : 'column-reverse', gap: 10, alignItems: rtl ? 'flex-end' : 'flex-start'}}>
      {first && <Words size={chain ? 56 : 40} color={QUIET} tight>{first}</Words>}
      <Words size={nameSize(second, column, 76)} tight>{second}</Words>
    </div>,
    <Words key="place" size={40} color={QUIET}>{place}</Words>,
  ]} picture={week ? weekPicture(week, locale, rtl, 580) : areaPicture([store], {left: rtl ? 0 : 580, top: 0, width: 620, height: 630}, {center: store.location, radius: 5, around: around(store.location, 5)})}/>;
}

/** The corners of a square this many miles from a point. */
const around = ({lat, lon}: LatLng, miles: number): LatLng[] => {
  const up = miles / 69, side = up / Math.cos(lat * Math.PI / 180);
  return [{lat: lat - up, lon: lon - side}, {lat: lat + up, lon: lon + side}];
};

function drawing(page: SitePage, locale: Locale, rtl: boolean) {
  if (page.kind === 'store') return storeImage(page.store, locale, rtl);
  const {t} = metaTranslator(locale), {stores} = page, count = stores.length;
  if (page.kind === 'city' || page.kind === 'independent' || page.kind === 'state') {
    const place = page.kind === 'state' ? page.state.name : `${page.city.city}, ${page.city.state}`, column = 540;
    const key = page.kind === 'city' ? page.brand ? 'cityBrand' : 'cityAll' : page.kind;
    const box = {left: rtl ? 0 : 590, top: 0, width: 610, height: 630};
    return <Frame rtl={rtl} column={column} words={[
      <Heading key="heading" rtl={rtl} text={t(`share.${key}`, {place: '\u0001', brand: page.kind === 'city' ? page.brand?.name ?? '' : ''})} name={place.replace(', ', ',\u00a0').replace(/,\u00a0(?!..$)/, ', ')} size={nameSize(place, column)}/>,
      <Words key="count" size={38} color={QUIET}>{page.kind === 'state' ? t('share.stores', {count}) : t('share.within', {count, radius: page.city.radiusMiles})}</Words>,
    ]} picture={page.kind === 'state' ? stores.length > 3 ? areaPicture(stores, box) : countryPicture(stores, {left: rtl ? 0 : 590, top: 122, width: 610, height: 386}) : areaPicture(stores, box, {center: page.center, radius: page.city.radiusMiles, around: around(page.center, page.city.radiusMiles)})}/>;
  }
  const heading = page.kind === 'brand' ? page.brand.name : t(page.kind === 'all' ? 'share.all' : 'share.home'), column = 430;
  return <Frame rtl={rtl} column={column} words={[
    <Words key="heading" size={nameSize(heading, column, page.kind === 'brand' ? 84 : 62)} tight>{heading}</Words>,
    <Words key="count" size={30} color={QUIET}>{t('share.country', {count})}</Words>,
  ]} picture={countryPicture(page.stores, {left: rtl ? 20 : 500, top: 97, width: 680, height: 430})}/>;
}

export function linkImage(page: SitePage, locale: string): ImageResponse {
  const language: Locale = isLocale(locale) ? locale : 'en', script = SCRIPT_FONT[language];
  return new ImageResponse(drawing(page, language, language === 'ar'), {
    ...LINK_IMAGE,
    fonts: [
      {name: 'Geist', data: geist(), weight: 600},
      ...(script ? [{name: 'Script', data: script(), weight: 600 as const}] : []),
    ],
  });
}
