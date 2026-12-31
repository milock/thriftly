import SearchPage from '@/components/search-page';
import {CITIES} from '@/lib/cities';
import {cityCentroid} from '@/lib/city-data';
import {prepareInitialSearch} from '@/lib/initial-search';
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

export default async function Page({searchParams}: {searchParams: Promise<SearchParams>}) {
  const initial = prepareInitialSearch(await searchParams);
  return <SearchPage key={JSON.stringify(initial.initialQuery)} {...initial} cities={initial.initialQuery ? [] : startCities()} />;
}
