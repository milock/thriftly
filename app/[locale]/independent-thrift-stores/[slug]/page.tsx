import type {Metadata} from 'next';
import {notFound} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {storeSchema} from '@/lib/store-schema';
import {getCity} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {datasetGeneratedAt, locateBundledStores} from '@/lib/locate';
import {pageMetadata, SITE_URL} from '@/lib/seo';
import {localizedPath} from '@/i18n/routing';
import {CityPage} from '@/components/city/city-page';
import {Coverage} from '@/components/city/coverage';
import {Questions} from '@/components/city/questions';
import {cityOrder} from '@/components/city/rows';

const SLUG='san-diego-ca';
const PATH=`/independent-thrift-stores/${SLUG}`;
export const revalidate=86400;
export const dynamicParams=false;
export function generateStaticParams(){return [{slug:SLUG}];}
function resolve(slug:string){
 if(slug!==SLUG)notFound();
 const city=getCity(slug);if(!city)notFound();
 const center=cityCentroid(slug);
 const stores=center?locateBundledStores(center,city.radiusMiles,['independent']):[];
 return {city,stores};
}
export async function generateMetadata({params}:{params:Promise<{locale:string;slug:string}>}):Promise<Metadata>{
 const {locale,slug}=await params; setRequestLocale(locale);const {city,stores}=resolve(slug);const t=await getTranslations({locale,namespace:'directory'});const place=`${city.city}, ${city.state}`;
 return pageMetadata(t('independentCityTitle',{place}),stores.length?t('independentCityDescription',{count:stores.length,radius:city.radiusMiles,place}):t('cityEmptyDescription',{place}),PATH,stores.length>0,locale);
}
export default async function IndependentCity({params}:{params:Promise<{locale:string;slug:string}>}){
 const {locale,slug}=await params; setRequestLocale(locale);const {city,stores}=resolve(slug);
 const t=await getTranslations({locale,namespace:'directory'});const p=await getTranslations({locale,namespace:'pages'});const place=`${city.city}, ${city.state}`;
 const title=t('independentCityTitle',{place});const date=datasetGeneratedAt(['independent']);
 const url=(path:string)=>SITE_URL+localizedPath(path,locale);
 const schema={'@context':'https://schema.org','@graph':[
  {'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:p('home'),item:url('/')},{'@type':'ListItem',position:2,name:t('allTitle'),item:url('/thrift-stores')},{'@type':'ListItem',position:3,name:title,item:url(PATH)}]},
  ...(stores.length?[{'@type':'ItemList',name:title,numberOfItems:stores.length,itemListElement:cityOrder(stores).slice(0,20).map((store,i)=>({'@type':'ListItem',position:i+1,item:storeSchema(store)}))}]:[]),
 ]};
 return <CityPage
  jsonLd={schema} title={title} city={city} stores={stores} base="independent-thrift-stores" brandIds={['independent']} listHeading={t('cityResults',{city:city.city})}
  crumbs={[{name:p('home'),href:'/'},{name:t('allTitle'),href:'/thrift-stores'},{name:place}]}
  intro={stores.length?t('countRadius',{count:stores.length,radius:city.radiusMiles,city:city.city}):t('cityEmpty',{city:city.city})}
 >
  <Questions items={[{q:t('coverageLabel'),a:<Coverage city={city} generated={date} note={t('independentPilotScope')} independent={t('independent')}/>}]}/>
  <Link href={`/thrift-stores/${slug}`} className="type-support mt-4 inline-flex min-h-11 items-center font-medium underline decoration-border underline-offset-4 hover:decoration-current">{t('allStores')}</Link>
 </CityPage>;
}
