import {createTranslator} from 'next-intl';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {CityFooter, CityHeader} from '@/components/city/chrome';
import {SpreadFigure} from '@/components/how-we-score/spread-figure';
import {ScoreParts, ScoreTile} from '@/components/thrift-score';
import {buttonVariants} from '@/components/ui/button';
import {Link} from '@/i18n/navigation';
import {formatPercent} from '@/lib/format';
import {allBundledStores, datasetGeneratedAt} from '@/lib/locate';
import {PART_KEYS, scoreSpread} from '@/lib/score-view';
import {pageMetadata} from '@/lib/seo';
import {PARTS} from '@/lib/store-score';
import {storeHref, storeLabel} from '@/lib/store-link';

const CODE = 'https://github.com/milock/thriftly/blob/main/lib/store-score.ts';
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
  const [p, ui, x] = await Promise.all([getTranslations('pages'), getTranslations('ui'), getTranslations('thrift')]);

  const digits = locale === 'ar' ? 'arab' : 'latn';
  const number = (value: number) => new Intl.NumberFormat(locale, {numberingSystem: digits}).format(value);
  const updated = datasetGeneratedAt();
  const scored = allBundledStores().filter(store => store.score.total !== null);
  const spread = scoreSpread(scored.map(store => store.score.total!));
  // The best known local shop among those we know the most parts of.
  const gaps = (store: (typeof scored)[number]) => Object.values(store.score.parts).filter(part => part === null).length;
  const example = scored.filter(store => store.local && store.street)
    .reduce<(typeof scored)[number] | undefined>((best, store) => !best || gaps(store) < gaps(best) || (gaps(store) === gaps(best) && (store.reviewCount ?? 0) > (best.reviewCount ?? 0)) ? store : best, undefined);
  const exampleHref = example && storeHref(example, locale);

  return (
    <div className="flex min-h-dvh flex-col">
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <nav aria-label={p('breadcrumb')} className="type-support text-muted-foreground"><Link href="/" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">{p('home')}</Link> <span aria-hidden>/</span> {p('methodShort')}</nav>

        <div className={`mt-2 ${HALVES} gap-y-4`}>
          <h1 className="type-page">{p('methodTitle')}</h1>
          <p className="max-w-[52ch] text-lg leading-relaxed lg:pt-0.5">{t('lead')}</p>
        </div>

        <section className={SECTION}>
          <h2 className="type-section">{t('partsTitle')}</h2>
          <dl className="space-y-6">
            {PART_KEYS.map(key => (
              <div key={key} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4">
                <dt className="col-start-2 type-row">{x(`part_${key}`)}</dt>
                <dd className="tabular col-start-1 row-span-2 row-start-1 text-3xl leading-none font-semibold tracking-tight">{formatPercent(PARTS[key].weight * 100, locale)}</dd>
                <dd className="col-start-2 mt-1 max-w-[56ch] type-body text-muted-foreground">{t(`${key}Body`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        {example && (
          <section className={SECTION} aria-labelledby="example">
            <h2 id="example" className="type-section">{t('exampleTitle')}</h2>
            <div className="surface p-4 sm:p-6">
              <div className="flex items-center gap-4">
                <ScoreTile score={example.score} size="lg" />
                <div className="min-w-0">
                  <p className="type-row">{exampleHref ? <a href={exampleHref} className="underline underline-offset-4"><bdi>{storeLabel(example)}</bdi></a> : <bdi>{storeLabel(example)}</bdi>}</p>
                  <p className="text-muted-foreground"><bdi dir="ltr">{[example.street, example.locality, example.region].filter(Boolean).join(', ')}</bdi></p>
                </div>
              </div>
              <ScoreParts score={example.score} className="mt-6" />
            </div>
          </section>
        )}

        <section className={SECTION}>
          <div className="max-w-[60ch] space-y-3 type-body">
            <h2 className="type-section">{t('spreadTitle')}</h2>
            <p>{t('curve')}</p>
            <p>{t('spreadBody', {low: number(spread.low), high: number(spread.high)})}</p>
          </div>
          <SpreadFigure spread={spread} label={t('spreadLabel')} half={t('spreadHalf')} number={number} />
        </section>

        <section className={SECTION}>
          <h2 className="type-section">{t('limitsTitle')}</h2>
          <ul className="max-w-[60ch] list-disc space-y-2 ps-5 type-body marker:text-muted-foreground">
            {(['limits0', 'limits1', 'limits2', 'limits3'] as const).map(key => <li key={key}>{t(key)}</li>)}
          </ul>
        </section>

        <section className={SECTION}>
          <h2 className="type-section">{t('sourceTitle')}</h2>
          <div className="max-w-[60ch] type-body">
            {updated && <p>{t('sourceBody', {date: new Intl.DateTimeFormat(locale, {dateStyle: 'long', timeZone: 'UTC', numberingSystem: digits}).format(new Date(updated))})}</p>}
            <p className="mt-3">{t.rich('sourceArea', {link: chunks => <a href="https://www.openstreetmap.org/copyright" className="underline underline-offset-4">{chunks}</a>})}</p>
            <a href={CODE} className="mt-1 inline-flex min-h-11 items-center underline underline-offset-4">{t('code')}</a>
            <div className="mt-5"><Link href="/search" className={buttonVariants({variant: 'brand', size: 'lg'})}>{ui('launch')}</Link></div>
          </div>
        </section>
      </main>
      <CityFooter />
    </div>
  );
}
