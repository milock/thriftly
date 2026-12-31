import {useTranslations, useLocale} from 'next-intl';
import {localizedPath} from '@/i18n/routing';
import type {GoodsScore} from '@/lib/types';
import {formatCurrency, formatPercent} from '@/lib/format';
import {hasNeighborhoodBaseline} from '@/lib/scoring';

/** Where a Visit score comes from, all at once: the points, then the neighborhood numbers behind them. */
export function ScoreBreakdown({score}: {score: GoodsScore}) {
  const t=useTranslations('ui'), l=useTranslations('listing'), locale=useLocale();
  const number=new Intl.NumberFormat(locale,{maximumFractionDigits:1,numberingSystem:locale==='ar'?'arab':'latn'});
  const visit=score.visit;
  if (!hasNeighborhoodBaseline(score)) return <p className="text-sm text-muted-foreground">{t('notScored')}</p>;
  const keys=Object.keys(score.factors) as Array<keyof GoodsScore['factors']>;
  const row='flex items-baseline justify-between gap-x-4 py-1.5';
  return <div className="text-sm leading-snug">
    <p className="tabular text-2xl font-semibold tracking-tight" data-score-total={Math.round(score.total)}>{number.format(Math.round(score.total))}<span className="text-sm font-normal tracking-normal text-muted-foreground"> / {number.format(100)}</span></p>
    {visit && <dl className="mt-2 divide-y">
      {Object.entries(visit.components).filter(([key])=>key!=='googleRatings').map(([key,part])=><div key={key} className={row} data-score-component={key}>
        <dt>{l(key==='neighborhood'?'neighborhoodScore':'walkability')}</dt>
        <dd className="tabular shrink-0 font-medium" data-score-points={part.contribution ?? 0}>{part.contribution===null?'—':<>{number.format(part.contribution)}<span className="font-normal text-muted-foreground"> / {number.format(part.effectiveWeight*100)}</span></>}</dd>
      </div>)}
    </dl>}
    <dl className="mt-1.5 border-t pt-1.5">{keys.map(key=>{const f=score.factors[key];return <div key={key} className="flex items-baseline justify-between gap-x-4 py-1"><dt className="text-muted-foreground">{t(key)}</dt><dd className="tabular shrink-0">{f.value==null?'—':key==='pctBachelorsPlus'?formatPercent(f.value,locale):key==='medianGrossRent'?t('monthly',{amount:formatCurrency(f.value,{locale})}):formatCurrency(f.value,{locale})}</dd></div>;})}</dl>
    <div className="mt-2 space-y-1.5 text-[0.8125rem] text-muted-foreground">
      <p>{t('tracts',{count:score.catchment.tractCount})}{score.catchment.population>0&&<> · {t('residents',{count:score.catchment.population})}</>}{keys.some(key=>score.factors[key].value===null)&&<>. {l('partialCensus')}</>}</p>
      <p>{l('scoreNote')} <a className="text-foreground underline underline-offset-4" href={localizedPath('/how-we-score',locale)}>{t('howScoreStores')}</a></p>
    </div>
  </div>;
}
