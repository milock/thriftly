import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CityHeader, CityFooter } from "@/components/city/chrome";
import { apart, chainsIn, hubCities, hubStores, knownHours, LOCAL_CITY, milesAcross, nearbyStates, otherTowns, sharedHours, stateOf } from "@/components/directory/data";
import { Finder } from "@/components/directory/finder";
import { HubQuestions } from "@/components/directory/hub-questions";
import { LinkedMap } from "@/components/directory/linked-map";
import { CountLinks, Crumbs, LocalShops, NearMe, Section } from "@/components/directory/parts";
import type { Place } from "@/components/directory/places";
import { SmallStateMap } from "@/components/directory/small-state-map";
import { StateCities } from "@/components/directory/state-cities";
import { StoreRows } from "@/components/directory/store-rows";
import { TownList } from "@/components/directory/town-list";
import { AreaMap } from "@/components/dot-map";
import { JsonLd } from "@/components/json-ld";
import { ScrollToTop } from "@/components/scroll-to-top";
import { localizedPath } from "@/i18n/routing";
import { getBrand } from "@/lib/brands";
import { getState, STATES } from "@/lib/cities";
import { cityCentroid } from "@/lib/city-data";
import { formatCount } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

const SITE_URL = "https://www.thriftly.xyz";
/** Up to this many stores, the page shows each one, numbered on the map. */
const HANDFUL = 12;

// Static: every store and city comes from the bundled list, no data fetch.
/** English pages are made with the site. The other languages' are made on their first visit and kept, so a deploy stays quick. */
export function generateStaticParams({ params }: { params: { locale: string } }) {
  return params.locale !== "en" ? [] : STATES.map((s) => ({ state: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ state: string; locale: string }>;
}): Promise<Metadata> {
  const { state, locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: "pages"});
  const s = getState(state);
  if (!s) return {};
  return pageMetadata(t("stateTitle", {place: s.name}), t("stateDescription", {place: s.name}), `/goodwill/state/${s.slug}`, true, locale);
}

export default async function StatePage({ params }: { params: Promise<{ state: string; locale: string }> }) {
  const { state, locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: "pages"});
  const d = await getTranslations({locale, namespace: "directory"});
  const s = getState(state);
  if (!s) notFound();
  const n = (value: number) => formatCount(value, locale);

  const cities = hubCities("goodwill").filter(({ city }) => city.state === s.code);
  const inside = hubStores("goodwill").filter(store => stateOf(store) === s.code);
  // No Goodwill stands inside the District of Columbia, but nine are a short ride from it.
  const stores = inside.length ? inside : cities.flatMap(({ stores }) => stores);
  const handful = stores.length <= HANDFUL
    ? [...stores].sort((a, b) => (a.locality ?? "").localeCompare(b.locality ?? "") || (a.street ?? "").localeCompare(b.street ?? "")) : null;
  const known = knownHours(stores);
  const towns = otherTowns("goodwill", s.code, locale).map(({ place }) => place);
  const cityPlaces = cities.map(({ city, stores }): Place => [city.city, stores.length]);
  const places = [{ code: s.code, name: s.name, slug: s.slug, count: inside.length, places: [...cityPlaces, ...towns] }];
  const { hours, counts } = sharedHours(cities.map(({ stores }) => stores));
  const chains = chainsIn(s.code, "goodwill"), near = nearbyStates("goodwill", s);
  const miles = n(cities[0]?.city.radiusMiles ?? 15);

  const base = SITE_URL + (locale === "en" ? "" : `/${locale}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t("home"), item: base },
          { "@type": "ListItem", position: 2, name: t("hubShort"), item: `${base}/goodwill` },
          { "@type": "ListItem", position: 3, name: s.name, item: `${base}/goodwill/state/${s.slug}` },
        ],
      },
      {
        "@type": "ItemList",
        name: t("stateList", {place: s.name}),
        itemListElement: cities.map(({ city: c }, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t("stateTitle", {place: `${c.city}, ${c.state}`}),
          item: `${base}/goodwill/${c.slug}`,
        })),
      },
    ],
  };

  const mapLabel = d("mapState", { n: stores.length, count: n(stores.length), place: s.name });
  const map = handful ? <SmallStateMap hub="goodwill" code={s.code} stores={handful} label={mapLabel} /> : (
    <AreaMap label={mapLabel} stores={stores} markers={apart(cities, milesAcross(stores.map(store => store.location)) * 0.05).map(({ city, stores }) => ({
      id: city.slug, location: cityCentroid(city.slug)!, name: city.city, label: d("cityOnMap", { n: stores.length, count: n(stores.length), city: city.city }),
      href: localizedPath(`/goodwill/${city.slug}`, locale),
    }))} className="[&_[data-map-marker][data-linked]]:underline [&_[data-map-marker][data-linked]]:decoration-2 [&_[data-map-marker][data-linked]]:underline-offset-3" />
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLd} />
      <ScrollToTop />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className="page-width page-body">
          <Crumbs steps={[["/", t("home")], ["/goodwill", t("hubShort")]]} here={s.name} />
          <LinkedMap className="mt-4 grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-2">
            <div className="min-w-0">
              <h1 className="type-page wrap-break-word">{t("stateTitle", {place: s.name})}</h1>
              <p className="type-body mt-3 max-w-[60ch] text-muted-foreground">
                {inside.length ? d("stateLead", { n: stores.length, count: n(stores.length) }) : d("stateOutside", { n: stores.length, count: n(stores.length), place: s.name, city: cities[0]?.city.city ?? s.name, miles })}
                {" "}{known ? d("stateKnown", { n: known, known: n(known) }) : d("stateUnknown")}
              </p>
              <NearMe hub="goodwill" className="mt-6">{d("nearMe", { brand: "Goodwill" })}</NearMe>
              {handful ? (
                <section className="mt-9">
                  <h2 className="type-section">{d("everyStore", { n: handful.length, count: n(handful.length) })}</h2>
                  <StoreRows stores={handful} lead="street" numbered className="mt-2 border-t border-border" />
                  {cities.length > 0 && <>
                    <h2 className="type-row mt-8">{d("byCity")}</h2>
                    <p className="type-support mt-0.5 text-muted-foreground">{d("countNote", { miles })}</p>
                    <CountLinks className="mt-2 border-t border-border lg:grid-cols-2" links={cities.map(({ city, stores }) => ({ href: `/goodwill/${city.slug}`, name: city.city, count: stores.length }))} />
                  </>}
                </section>
              ) : (
                <section className="mt-6">
                  <h2 className="sr-only">{t("stateList", {place: s.name})}</h2>
                  <Finder hub="goodwill" states={places} label={d("findTown")} placeholder={d("findTownPlaceholder", { city: towns[0]?.[0] ?? cityPlaces[0]?.[0] ?? "" })} limit={12}>
                    <div className="mt-4"><StateCities code={s.code} cities={cityPlaces} hours={hours} counts={counts} /></div>
                  </Finder>
                  <p className="type-support mt-3 text-muted-foreground">{d("countNote", { miles })}</p>
                </section>
              )}
            </div>
            {/* It stays beside the list where the window is tall enough to show all of it. */}
            <div className="[@media(min-height:47rem)]:lg:sticky [@media(min-height:47rem)]:lg:top-20">{map}</div>
          </LinkedMap>

          {!handful && towns.length > 0 && <TownList code={s.code} towns={towns} />}
          {s.code === LOCAL_CITY.state && <LocalShops />}
          {chains.length > 0 && <Section title={d("otherChainsIn", { place: s.name })}>
            <CountLinks className="border-t border-border sm:border-0" links={[
              { href: `/thrift-stores#${s.slug}`, name: d("allStores"), count: hubStores("thrift-stores").filter(store => stateOf(store) === s.code).length },
              ...chains.map(({ brand, count }) => ({ href: `/${brand.id}#${s.slug}`, name: brand.name, count })),
            ]} />
          </Section>}
          {near.length > 0 && <Section title={d("nearStates")}><CountLinks className="border-t border-border sm:border-0" links={near.map(({ state, count }) => ({ href: `/goodwill/state/${state.slug}`, name: state.name, count }))} /></Section>}
          <HubQuestions brand={getBrand("goodwill")} />
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
