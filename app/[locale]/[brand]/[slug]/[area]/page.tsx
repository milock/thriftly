import type {Metadata} from 'next';
import {notFound, permanentRedirect} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {AreaLinks} from '@/components/city/area-links';
import {CityPage} from '@/components/city/city-page';
import {cityOrder} from '@/components/city/rows';
import {Link} from '@/i18n/navigation';
import {localizedPath} from '@/i18n/routing';
import {areasOf, getArea, listedAreas, type Area} from '@/lib/areas';
import {STATES} from '@/lib/cities';
import {prerendered} from '@/lib/prerender';
import {pageMetadata, SITE_URL} from '@/lib/seo';
import {storeSchema} from '@/lib/store-schema';

type Props = {params: Promise<{locale: string; brand: string; slug: string; area: string}>};

/** The best thrift stores of a neighborhood. The biggest ones are made with the site, the rest on their first visit. */
export function generateStaticParams() {
  return prerendered(listedAreas().sort((a, b) => b.stores.length - a.stores.length).slice(0, 60)).map(({slug}) => { const [town, area] = slug.split('/'); return {locale: 'en', brand: 'thrift-stores', slug: town, area}; });
}
function resolve({brand, slug, area, locale}: Awaited<Props['params']>): Area {
  const found = brand === 'thrift-stores' ? getArea(slug, area) : undefined;
  if (!found) notFound();
  if (found.slug !== `${slug}/${area}`) permanentRedirect(localizedPath(`/thrift-stores/${found.slug}`, locale));
  return found;
}

export async function generateMetadata({params}: Props): Promise<Metadata> {
  const {locale, ...rest} = await params;
  setRequestLocale(locale);
  const area = resolve({locale, ...rest}), t = await getTranslations({locale, namespace: 'directory'});
  return pageMetadata(t('areaTitle', {place: area.place}), t('areaIntro', {place: area.place, count: area.stores.length}), `/thrift-stores/${area.slug}`, true, locale);
}

export default async function AreaPage({params}: Props) {
  const {locale, ...rest} = await params;
  setRequestLocale(locale);
  const area = resolve({locale, ...rest}), {town} = area, stores = [...area.stores];
  const [t, p] = await Promise.all([getTranslations({locale, namespace: 'directory'}), getTranslations({locale, namespace: 'pages'})]);
  const state = STATES.find(({code}) => code === area.state)!, title = t('areaTitle', {place: area.place});
  const crumbs = [
    {name: p('home'), href: '/'}, {name: t('allTitle'), href: '/thrift-stores'}, {name: state.name, href: `/thrift-stores/state/${state.slug}`},
    {name: `${town.city}, ${town.state}`, href: `/thrift-stores/${town.slug}`}, {name: area.name, href: `/thrift-stores/${area.slug}`},
  ];
  const jsonLd = {'@context': 'https://schema.org', '@graph': [
    {'@type': 'BreadcrumbList', itemListElement: crumbs.map(({name, href}, i) => ({'@type': 'ListItem', position: i + 1, name, item: SITE_URL + localizedPath(href, locale)}))},
    {'@type': 'ItemList', name: title, numberOfItems: stores.length, itemListOrder: 'https://schema.org/ItemListOrderDescending', itemListElement: cityOrder(stores).slice(0, 20).map((store, i) => ({'@type': 'ListItem', position: i + 1, item: storeSchema(store)}))},
  ]};
  return (
    <CityPage
      jsonLd={jsonLd} title={title} city={area} stores={stores} base="thrift-stores" brandIds={[]} tabs={false} listHeading={t('cityResults', {city: area.name})}
      crumbs={crumbs.map((crumb, i) => i === crumbs.length - 1 ? {name: crumb.name} : crumb)} intro={t('areaIntro', {place: area.place, count: stores.length})}
    >
      <AreaLinks areas={areasOf(town).filter(other => other.slug !== area.slug)} city={town.city}/>
      <Link href={`/thrift-stores/${town.slug}`} className="type-support mt-3 inline-flex min-h-11 items-center font-medium underline decoration-border underline-offset-4 hover:decoration-current">{t('allIn', {place: town.city})}</Link>
    </CityPage>
  );
}
