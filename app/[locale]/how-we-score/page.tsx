import type {ReactNode} from 'react';
import {Check, X} from 'lucide-react';
import {createTranslator} from 'next-intl';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {CityFooter, CityHeader} from '@/components/city/chrome';
import {Detail} from '@/components/how-we-score/detail';
import {LevelFigure} from '@/components/how-we-score/level-figure';
import {PartsTable} from '@/components/how-we-score/parts-table';
import {SpreadFigure} from '@/components/how-we-score/spread-figure';
import {buttonVariants} from '@/components/ui/button';
import {Link} from '@/i18n/navigation';
import {BRANDS} from '@/lib/brands';
import {formatCurrency, formatPercent} from '@/lib/format';
import {allBundledStores, datasetGeneratedAt} from '@/lib/locate';
import {hasNeighborhoodBaseline} from '@/lib/scoring';
import {CATCHMENT_RADIUS_MILES, measuredParts, SCORE_PARTS, scoreSpread, type ScorePart} from '@/lib/score-parts';
import {pageMetadata} from '@/lib/seo';
import {storeHref} from '@/lib/store-link';

/** A local shop in San Diego. If it ever leaves the list, the next store with every part known steps in. */
const EXAMPLE_ID = 'independent/humble-heart-ocean-beach';
const REPO = 'https://github.com/milock/thriftly/blob/main/lib';

/** Every row of this page shares one split, so its second column starts at the same edge all the way down. */
const HALVES = 'grid grid-cols-[minmax(0,1fr)] gap-x-12 lg:grid-cols-[repeat(2,minmax(0,1fr))]';
const SECTION = `section-gap ${HALVES} gap-y-5 border-t border-border pt-8 lg:pt-10`;

type Props = {params: Promise<{locale: string}>};
export async function generateMetadata({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: 'pages'});
  return pageMetadata(t('methodTitle'), t('methodDescription'), '/how-we-score', true, locale);
}

export default async function MethodologyPage({params}: Props) {
  const {locale} = await params;
  setRequestLocale(locale);
  // These messages stay on the server. The shared ones are sent to the browser with every page.
  const messages: typeof import('@/messages/score/en.json') = (await import(`@/messages/score/${locale}.json`)).default;
  const t = createTranslator({locale, messages});
  const [p, ui, l] = await Promise.all([getTranslations('pages'), getTranslations('ui'), getTranslations('listing')]);

  const digits = locale === 'ar' ? 'arab' : 'latn';
  const share = (value: number) => new Intl.NumberFormat(locale, {style: 'percent', maximumFractionDigits: 2, numberingSystem: digits}).format(value / 100);
  const number = (value: number, decimals = 0) => new Intl.NumberFormat(locale, {maximumFractionDigits: decimals, numberingSystem: digits}).format(value);
  const oneDecimal = (value: number) => new Intl.NumberFormat(locale, {minimumFractionDigits: 1, maximumFractionDigits: 1, numberingSystem: digits}).format(value);
  const date = (value: string) => new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC', numberingSystem: digits}).format(new Date(value));
  const partName = (part: ScorePart) => part.key === 'walkability' ? l('walkability') : ui(part.key);
  const amount = (part: ScorePart, value: number) => part.unit === 'percent' ? formatPercent(value, locale)
    : part.unit === 'index' ? number(value, 1)
    : part.unit === 'dollarsPerMonth' ? t('perMonth', {amount: formatCurrency(value, {locale})})
    : formatCurrency(value, {locale});

  const stores = allBundledStores();
  const scored = stores.filter(store => hasNeighborhoodBaseline(store.score));
  const spread = scoreSpread(scored.map(store => store.score.total));
  const example = [...scored].sort((a, b) => Number(b.id === EXAMPLE_ID) - Number(a.id === EXAMPLE_ID))
    .find(store => store.street && measuredParts(store.score));
  const parts = example && measuredParts(example.score);
  const total = example?.score.total ?? 0;

  return (
    <div className="flex min-h-dvh flex-col">
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <nav aria-label={p('breadcrumb')} className="type-support text-muted-foreground"><Link href="/" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">{p('home')}</Link> <span aria-hidden>/</span> {p('methodShort')}</nav>

        <div className={`mt-2 ${HALVES} gap-y-4`}>
          <h1 className="type-page">{p('methodTitle')}</h1>
          <p className="max-w-[52ch] text-lg leading-relaxed lg:pt-0.5">{t('lead')}</p>
        </div>

        {example && parts && (
          <section className="section-gap" aria-labelledby="example">
            <h2 id="example" className="type-section">{t('exampleTitle')}</h2>
            <p className="mt-2 max-w-[64ch] type-body text-muted-foreground">
              {t.rich('exampleIntro', {
                name: example.name,
                // Isolated, so an Arabic sentence does not reorder the house number.
                address: `\u2068${[example.street, example.locality].filter(Boolean).join(', ')}\u2069`, score: number(Math.round(total)),
                store: chunks => { const href = storeHref(example, locale); return href
                  ? <a href={href} className="font-medium text-foreground underline underline-offset-4"><bdi>{chunks}</bdi></a>
                  : <bdi className="font-medium text-foreground">{chunks}</bdi>; },
              })}
            </p>
            <div className={`surface mt-5 ${HALVES} gap-y-8 p-4 sm:p-6 lg:p-8`}>
              <div>
                <LevelFigure parts={parts} total={total} number={number}
                  label={t('figureLabel', {parts: new Intl.ListFormat(locale, {type: 'unit'}).format(parts.map(part => `${partName(part)} ${number(part.level)}`)), score: number(Math.round(total))})} />
                <div className="mt-5 max-w-[56ch] space-y-1 type-support text-muted-foreground">
                  {(['readWidth', 'readHeight', 'readLevel'] as const).map(key => <p key={key}>{t.rich(key, {b: chunks => <strong className="font-semibold text-foreground">{chunks}</strong>})}</p>)}
                </div>
              </div>
              <PartsTable caption={t('tableCaption', {name: example.name})}
                columns={[t('part'), t('level'), t('points')]}
                rows={parts.map(part => ({
                  name: partName(part), value: part.unit === 'index' ? t('epaScale', {value: number(part.value, 1)}) : amount(part, part.value), level: number(part.level),
                  points: t.rich('pointsOf', {earned: oneDecimal(part.earned), points: number(part.points, 2), of: chunks => <span className="text-muted-foreground whitespace-nowrap @max-sm:block @max-sm:text-sm @max-[13rem]:inline">{chunks}</span>}),
                }))}
                total={{name: t('total'), note: t('shownAs', {score: number(Math.round(total))}), points: oneDecimal(total)}} number={number} />
            </div>
          </section>
        )}

        <div className={`section-gap ${HALVES} gap-y-7`}>
          <Points title={t('tells')} icon={<Check aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />} items={[t('tells0'), t('tells1')]} />
          <Points title={t('cannot')} icon={<X aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground" />} items={[t('cannot0'), t('cannot1'), t('cannot2')]} />
        </div>

        <section className={SECTION}>
          <div className="max-w-[60ch] space-y-3 type-body">
            <h2 className="type-section">{t('spreadTitle')}</h2>
            <p>{t('spreadBody', {count: number(spread.count), low: number(spread.low), high: number(spread.high), top: number(spread.top)})}</p>
            <p>{t('spreadNot')}</p>
          </div>
          <div className="lg:pt-1.5">
            <SpreadFigure spread={spread} label={t('spreadLabel')} half={t('spreadHalf')} number={number} />
            <p className="mt-2 type-support text-muted-foreground">{t('spreadColors')}</p>
          </div>
        </section>

        <div className={`${SECTION} gap-y-10`}>
          {/* Stays beside the details while a long one is open. */}
          <section className="max-w-[60ch] space-y-3 self-start type-body lg:sticky lg:top-24">
            <h2 className="type-section">{t('whyTitle')}</h2>
            <p>{t('whyBody')}</p>
            <p>{t('whyUse')}</p>
          </section>
          <section>
            <h2 className="type-section">{t('detailsTitle')}</h2>
            <div className="mt-3 border-t border-border">
              <Detail title={t('scaleTitle')}>
                <p>{t('scaleBody')}</p>
                <div className="@container">
                  <table className="w-full text-start type-support tabular text-foreground sm:text-[0.9375rem]">
                    <thead className="text-muted-foreground"><tr>
                      <th scope="col" className="pb-2 text-start font-normal">{t('part')}</th>
                      <th scope="col" className="ps-3 pb-2 text-end font-normal @max-md:hidden">{t('levelZero')}</th>
                      <th scope="col" className="ps-3 pb-2 text-end font-normal @max-md:hidden">{t('levelFull')}</th>
                      <th scope="col" className="ps-3 pb-2 text-end font-normal">{t('share')}</th>
                    </tr></thead>
                    <tbody>{SCORE_PARTS.map(part => <tr key={part.key} className="border-t border-border">
                      <th scope="row" className="py-2.5 text-start font-normal">
                        {partName(part)}
                        {/* Where four columns do not fit, the two ends go under the name. */}
                        <span className="block text-muted-foreground @md:hidden"><bdi>{amount(part, part.low)}</bdi> – <bdi>{amount(part, part.high)}</bdi></span>
                      </th>
                      <td className="py-2.5 ps-3 text-end @max-md:hidden">{amount(part, part.low)}</td>
                      <td className="py-2.5 ps-3 text-end @max-md:hidden">{amount(part, part.high)}</td>
                      <td className="py-2.5 ps-3 text-end">{share(part.points)}</td>
                    </tr>)}</tbody>
                  </table>
                </div>
              </Detail>
              <Detail title={t('areaTitle')}><p>{t('areaBody', {radius: number(CATCHMENT_RADIUS_MILES)})}</p></Detail>
              <Detail title={t('missingTitle')}><p>{t('missingBody', {notScored: ui('notScored'), count: stores.length - scored.length, formatted: number(stores.length - scored.length)})}</p></Detail>
              <Detail title={t('listingsTitle')}><p>{t('listingsBody')}</p></Detail>
              <Detail title={t('sourcesTitle')}>
                <p>{t('sourcesBody')}</p>
                <p>{t('sourcesRefresh')}</p>
                <p className="font-medium text-foreground">{t('sourcesDates')}</p>
                <dl className="border-t border-border type-support text-foreground">
                  {BRANDS.map(brand => { const updated = datasetGeneratedAt([brand.id]); return updated && (
                    <div key={brand.id} className="flex flex-wrap justify-between gap-x-4 border-b border-border py-2.5"><dt><bdi>{brand.name}</bdi></dt><dd className="text-muted-foreground"><time dateTime={updated.slice(0, 10)}>{date(updated)}</time></dd></div>
                  ); })}
                </dl>
                <ul>
                  {([
                    ['atpData', 'https://www.alltheplaces.xyz/'], ['cc0', 'https://creativecommons.org/publicdomain/zero/1.0/'],
                    ['osmData', 'https://www.openstreetmap.org/copyright'], ['acsData', 'https://www.census.gov/data/developers/data-sets/acs-5year/2022.html'],
                    ['epaData', 'https://www.epa.gov/smartgrowth/national-walkability-index-user-guide-and-methodology'],
                    ['code', `${REPO}/visit-score.ts`], ['ranges', `${REPO}/reference-ranges.ts`],
                  ] as const).map(([key, href]) => <li key={key}><a href={href} className="inline-flex min-h-11 items-center py-1.5 text-foreground underline underline-offset-4 sm:pointer-fine:min-h-9">{t(key)}</a></li>)}
                </ul>
              </Detail>
            </div>
          </section>
        </div>

        <section className={SECTION}>
          <h2 className="type-section">{t('planTitle')}</h2>
          <div>
            <p className="max-w-[60ch] type-body">{t('planBody')}</p>
            <Link href="/search" className={buttonVariants({variant: 'brand', size: 'lg', className: 'mt-5 h-auto min-h-11 max-w-full whitespace-normal py-2 text-center'})}>{ui('launch')}</Link>
          </div>
        </section>
      </main>
      <CityFooter />
    </div>
  );
}

function Points({title, icon, items}: {title: string; icon: ReactNode; items: string[]}) {
  return (
    <section>
      <h2 className="type-row">{title}</h2>
      <ul className="mt-2 space-y-1.5 type-body">
        {items.map(item => <li key={item} className="flex gap-2.5">{icon}<span>{item}</span></li>)}
      </ul>
    </section>
  );
}
