import type {ReactNode} from 'react';
import {Check, X} from 'lucide-react';
import {createTranslator} from 'next-intl';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {CityFooter, CityHeader} from '@/components/city/chrome';
import {Detail} from '@/components/how-we-score/detail';
import {LevelFigure} from '@/components/how-we-score/level-figure';
import {SpreadFigure} from '@/components/how-we-score/spread-figure';
import {buttonVariants} from '@/components/ui/button';
import {Link} from '@/i18n/navigation';
import {BRANDS} from '@/lib/brands';
import {formatCurrency, formatPercent} from '@/lib/format';
import {allBundledStores, datasetGeneratedAt} from '@/lib/locate';
import {WEIGHTS} from '@/lib/reference-ranges';
import {hasNeighborhoodBaseline} from '@/lib/scoring';
import {CATCHMENT_RADIUS_MILES, measuredParts, SCORE_PARTS, scoreSpread, type ScorePart} from '@/lib/score-parts';
import {pageMetadata} from '@/lib/seo';
import {storeHref} from '@/lib/store-link';

/** A local shop in San Diego. If it ever leaves the list, the next store with every part known steps in. */
const EXAMPLE_ID = 'independent/humble-heart-ocean-beach';
const REPO = 'https://github.com/milock/thriftly/blob/main/lib';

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
  const census = SCORE_PARTS.filter((part): part is ScorePart & {key: keyof typeof WEIGHTS} => part.key !== 'walkability');
  const walkability = SCORE_PARTS.find(part => part.key === 'walkability')!;

  return (
    <div className="flex min-h-dvh flex-col">
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <nav aria-label={p('breadcrumb')} className="type-support text-muted-foreground"><Link href="/" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">{p('home')}</Link> <span aria-hidden>/</span> {p('methodShort')}</nav>

        <div className="mt-2 grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <h1 className="type-page">{p('methodTitle')}</h1>
            <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-muted-foreground">{t('lead')}</p>
          </div>
          <div className="space-y-6 lg:pt-1">
            <Points title={t('tells')} icon={<Check aria-hidden className="mt-1 size-4 shrink-0" />} items={[t('tells0'), t('tells1')]} />
            <Points title={t('cannot')} icon={<X aria-hidden className="mt-1 size-4 shrink-0" />} items={[t('cannot0'), t('cannot1'), t('cannot2')]} />
          </div>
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
            <div className="surface mt-5 grid gap-x-12 gap-y-8 p-4 sm:p-6 lg:grid-cols-2 lg:p-8">
              <div>
                <LevelFigure parts={parts} total={total} number={number}
                  label={t('figureLabel', {parts: new Intl.ListFormat(locale, {type: 'unit'}).format(parts.map(part => `${partName(part)} ${number(part.level)}`)), score: number(Math.round(total))})} />
                <div className="mt-5 max-w-[56ch] space-y-1 type-support text-muted-foreground">
                  {(['readWidth', 'readHeight', 'readLevel'] as const).map(key => <p key={key}>{t.rich(key, {b: chunks => <strong className="font-semibold text-foreground">{chunks}</strong>})}</p>)}
                </div>
              </div>
              <table className="w-full self-start text-start tabular">
                <caption className="sr-only">{t('tableCaption', {name: example.name})}</caption>
                <thead className="type-support text-muted-foreground">
                  <tr>
                    <th scope="col" className="pb-2 text-start font-normal">{t('part')}</th>
                    <th scope="col" className="ps-3 pb-2 text-end font-normal">{t('level')}</th>
                    <th scope="col" className="ps-3 pb-2 text-end font-normal">{t('points')}</th>
                  </tr>
                </thead>
                <tbody>
                  {parts.map((part, i) => (
                    <tr key={part.key} className="border-t border-border align-top">
                      <th scope="row" className="py-3 text-start font-normal">
                        <span className="flex gap-3">
                          <span aria-hidden className="w-3 shrink-0 text-muted-foreground">{number(i + 1)}</span>
                          <span>
                            <span className="block font-medium">{partName(part)}</span>
                            <span className="block type-support text-muted-foreground">{part.unit === 'index' ? t('epaScale', {value: number(part.value, 1)}) : amount(part, part.value)}</span>
                          </span>
                        </span>
                      </th>
                      <td className="py-3 ps-3 text-end">{number(part.level)}</td>
                      <td className="py-3 ps-3 text-end whitespace-nowrap">{t.rich('pointsOf', {earned: oneDecimal(part.earned), points: number(part.points, 2), of: chunks => <span className="text-muted-foreground max-sm:block max-sm:text-sm">{chunks}</span>})}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-foreground align-top">
                    <th scope="row" colSpan={2} className="pt-3 text-start font-semibold">{t('total')}</th>
                    <td className="ps-3 pt-3 text-end font-semibold">{oneDecimal(total)}<span className="block type-support font-normal text-muted-foreground">{t('shownAs', {score: number(Math.round(total))})}</span></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}

        <Section title={t('spreadTitle')}>
          <div className="max-w-[64ch] space-y-3 type-body text-muted-foreground">
            <p>{t('spreadBody', {count: number(spread.count), low: number(spread.low), high: number(spread.high), top: number(spread.top)})}</p>
            <p>{t('spreadNot')}</p>
          </div>
          <div className="mt-6 max-w-2xl">
            <SpreadFigure spread={spread} label={t('spreadLabel')} half={t('spreadHalf')} number={number} />
            <p className="mt-2 type-support text-muted-foreground">{t('spreadColors')}</p>
          </div>
        </Section>

        <Section title={t('whyTitle')}>
          <div className="max-w-[64ch] space-y-3 type-body text-muted-foreground">
            <p>{t('whyBody')}</p>
            <p className="text-foreground">{t('whyUse')}</p>
          </div>
        </Section>

        <Section title={t('detailsTitle')}>
          <div className="border-t border-border">
            <Detail title={t('scaleTitle')}>
              <p>{t('scaleBody')}</p>
              <table className="w-full text-start type-support tabular text-foreground sm:text-[0.9375rem]">
                <thead className="text-muted-foreground"><tr>
                  <th scope="col" className="pb-2 text-start font-normal">{t('part')}</th>
                  <th scope="col" className="ps-3 pb-2 text-end font-normal max-sm:hidden">{t('levelZero')}</th>
                  <th scope="col" className="ps-3 pb-2 text-end font-normal max-sm:hidden">{t('levelFull')}</th>
                  <th scope="col" className="ps-3 pb-2 text-end font-normal">{t('share')}</th>
                </tr></thead>
                <tbody>{SCORE_PARTS.map(part => <tr key={part.key} className="border-t border-border">
                  <th scope="row" className="py-2.5 text-start font-normal">
                    {partName(part)}
                    {/* A phone has no room for four columns, so the two ends go under the name. */}
                    <span className="block text-muted-foreground sm:hidden"><bdi>{amount(part, part.low)}</bdi> – <bdi>{amount(part, part.high)}</bdi></span>
                  </th>
                  <td className="py-2.5 ps-3 text-end max-sm:hidden">{amount(part, part.low)}</td>
                  <td className="py-2.5 ps-3 text-end max-sm:hidden">{amount(part, part.high)}</td>
                  <td className="py-2.5 ps-3 text-end">{part.key === 'walkability' ? '' : formatPercent(WEIGHTS[part.key] * 100, locale)}</td>
                </tr>)}</tbody>
              </table>
              <p>{t('scaleShares', {census: formatPercent(census.reduce((sum, part) => sum + part.points, 0), locale), walkability: formatPercent(walkability.points, locale)})}</p>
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
        </Section>

        <Section title={t('planTitle')}>
          <p className="max-w-[64ch] type-body text-muted-foreground">{t('planBody')}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/search" className={buttonVariants({variant: 'brand', size: 'lg'})}>{ui('launch')}</Link>
          </div>
        </Section>
      </main>
      <CityFooter />
    </div>
  );
}

function Points({title, icon, items}: {title: string; icon: ReactNode; items: string[]}) {
  return (
    <div>
      <h2 className="type-row">{title}</h2>
      <ul className="mt-2 space-y-1.5 text-[0.9375rem] leading-normal text-muted-foreground">
        {items.map(item => <li key={item} className="flex gap-2.5">{icon}<span>{item}</span></li>)}
      </ul>
    </div>
  );
}

function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <section className="section-gap grid gap-x-12 gap-y-4 border-t border-border pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)] lg:pt-10">
      <h2 className="type-section">{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
