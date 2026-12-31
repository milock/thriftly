import {Link} from '@/i18n/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {pageMetadata,SITE_URL} from '@/lib/seo';
import {CityPage} from '@/components/city/city-page';
import {Questions} from '@/components/city/questions';
import {getCity} from '@/lib/cities';
import {losAngelesOutlets} from '@/lib/outlets';

export async function generateMetadata({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: 'pages'});
  return pageMetadata(t('outletMeta'),t('outletDescription'),'/goodwill/los-angeles-ca/outlets',losAngelesOutlets().length > 0,locale);
}
export default async function LosAngelesOutlets({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations('pages');
  const outlets = losAngelesOutlets();
  const base = SITE_URL + (locale === 'en' ? '' : `/${locale}`);
  const jsonLd = {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[
    {name:t('home'),item:base},{name:t('laStores'),item:base+'/goodwill/los-angeles-ca'},{name:t('laOutlets'),item:base+'/goodwill/los-angeles-ca/outlets'}
  ].map((x,i)=>({'@type':'ListItem',position:i+1,...x}))};
  const links = 'type-support mt-2 flex flex-wrap gap-x-6 font-medium [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a]:underline [&>a]:decoration-border [&>a]:underline-offset-4 [&>a:hover]:decoration-current';
  return <CityPage
    jsonLd={jsonLd} title={t('outletTitle')} intro={t('outletIntro')} city={getCity('los-angeles-ca')!} stores={outlets} base="goodwill" brandIds={['goodwill']} brand="Goodwill" tabs={false} listHeading={t('addresses')}
    crumbs={[{name: t('home'), href: '/'}, {name: t('laStores'), href: '/goodwill/los-angeles-ca'}, {name: t('outlets')}]}
  >
    <div className="section-gap grid gap-x-12 gap-y-10 md:grid-cols-2">
      <section><h2 className="type-section">{t('checkOperator')}</h2><p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{t('operatorBody')}</p><div className={links}><a href="https://www.goodwillsocal.org/outlet-store/">{t('operatorPage')}</a><a href="https://www.goodwillsocal.org/shop/goodwill-locator/">{t('operatorLocator')}</a></div></section>
      <section><h2 className="type-section">{t('regularTitle')}</h2><p className="mt-2 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{t('regularBody')}</p><div className={links}><Link href="/goodwill/los-angeles-ca">{t('compareLA')}</Link><Link href="/how-we-score">{t('understand')}</Link></div></section>
    </div>
    <Questions items={[{q: t('sources'), a: <p>{t('outletSource')}</p>}]}/>
  </CityPage>;
}
