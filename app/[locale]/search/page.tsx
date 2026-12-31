import {getLocale, getTranslations} from 'next-intl/server';
import {CountryMap} from '@/components/dot-map';
import SearchPage from '@/components/search-page';
import {CITIES} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {formatCount} from '@/lib/format';
import {prepareInitialSearch} from '@/lib/initial-search';
import {allBundledStores} from '@/lib/locate';
import type {SearchParams} from '@/lib/search-query';

// Results depend on the request's coordinates, so the page renders per request.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;

/** Somewhere to begin for a visitor whose location we do not know. */
const START = ['new-york-ny', 'los-angeles-ca', 'chicago-il', 'houston-tx', 'phoenix-az', 'san-diego-ca', 'denver-co', 'seattle-wa'];

function startCities() {
  return START.flatMap(slug => {
    const city = CITIES.find(city => city.slug === slug), center = cityCentroid(slug);
    if (!city || !center) return [];
    const name = `${city.city}, ${city.state}`;
    return [{name, href: `/search?${new URLSearchParams({lat: String(center.lat), lon: String(center.lon), radius: String(city.radiusMiles), label: name})}`}];
  });
}

/** Every store we list, beside those cities. */
async function country() {
  const t = await getTranslations('ui'), stores = allBundledStores();
  return <CountryMap stores={stores} label={t('startMap', {n: stores.length, count: formatCount(stores.length, await getLocale())})} />;
}

export default async function Page({searchParams}: {searchParams: Promise<SearchParams>}) {
  const initial = prepareInitialSearch(await searchParams);
  const start = !initial.initialQuery;
  return <SearchPage key={JSON.stringify(initial.initialQuery)} {...initial} cities={start ? startCities() : []} picture={start && await country()} />;
}
