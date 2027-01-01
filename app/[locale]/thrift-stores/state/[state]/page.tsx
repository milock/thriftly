import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { StoreLinks } from "@/components/city/more-stores";
import { chainsIn, hubCities, hubStores, nearbyStates, sharedHours, stateOf } from "@/components/directory/data";
import { Finder } from "@/components/directory/finder";
import { CountLinks, Crumbs, Fold, NearMe, Section } from "@/components/directory/parts";
import type { Place } from "@/components/directory/places";
import { StateCities } from "@/components/directory/state-cities";
import { StoreRows } from "@/components/directory/store-rows";
import { StreetMap } from "@/components/street-map";
import { JsonLd } from "@/components/json-ld";
import { ScrollToTop } from "@/components/scroll-to-top";
import { localizedPath } from "@/i18n/routing";
import { getCity, getState, STATES } from "@/lib/cities";
import { cityCentroid } from "@/lib/city-data";
import { packDots } from "@/lib/map-dots";
import { formatCount } from "@/lib/format";
import { byScore } from "@/lib/score-view";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { hasTownPage, storesOfSmallTowns, townsInState } from "@/lib/towns";

const HUB = "thrift-stores";
/** Past this many towns the list starts closed. The field above it finds any of them. */
const OPEN_UP_TO = 60;

/** English pages are made with the site. Other languages are made on their first visit and kept. */
export function generateStaticParams() {
  return STATES.map(({ slug }) => ({ locale: "en", state: slug }));
}

type Params = Promise<{ state: string; locale: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { state, locale } = await params;
  setRequestLocale(locale);
  const s = getState(state);
  if (!s) notFound();
  const t = await getTranslations({ locale, namespace: "directory" });
  return pageMetadata(t("cityAllTitle", { place: s.name }), t("allDescription"), `/${HUB}/state/${s.slug}`, true, locale);
}

/** Every thrift store of a state: its cities, its towns, and the stores of places too small for a page. */
export default async function StoresInState({ params }: { params: Params }) {
  const { state, locale } = await params;
  setRequestLocale(locale);
  const s = getState(state);
  if (!s) notFound();
  const t = await getTranslations({ locale, namespace: "directory" });
  const p = await getTranslations({ locale, namespace: "pages" });
  const n = (value: number) => formatCount(value, locale);

  const stores = hubStores(HUB).filter(store => stateOf(store) === s.code);
  const cities = hubCities(HUB).filter(({ city }) => city.state === s.code);
  const all = townsInState(s.code), towns = all.filter(town => hasTownPage(town) && !getCity(town.slug)), small = storesOfSmallTowns(s.code);
  const cityPlaces = cities.map(({ city, stores }): Place => [city.city, stores.length]);
  const places = [{ code: s.code, name: s.name, slug: s.slug, count: stores.length, places: [...cityPlaces, ...towns.map((town): Place => [town.city, town.stores.length])] }];
  const { hours, counts } = sharedHours(cities.map(({ stores }) => stores));
  const local = stores.filter(store => store.local).sort(byScore).slice(0, 6);
  const near = nearbyStates(HUB, s), chains = chainsIn(s.code), title = t("cityAllTitle", { place: s.name });

  const crumbs = [{ name: p("home"), href: "/" }, { name: t("allTitle"), href: `/${HUB}` }, { name: s.name, href: `/${HUB}/state/${s.slug}` }];
  const url = (path: string) => SITE_URL + localizedPath(path, locale);
  const linked = [...cities.map(({ city }) => city), ...towns];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: crumbs.map(({ name, href }, i) => ({ "@type": "ListItem", position: i + 1, name, item: url(href) })) },
      { "@type": "ItemList", name: title, numberOfItems: linked.length, itemListElement: linked.map((city, i) => ({ "@type": "ListItem", position: i + 1, name: `${city.city}, ${city.state}`, item: url(`/${HUB}/${city.slug}`) })) },
    ],
  };
  const map = <StreetMap label={t("mapAllIn", { count: n(stores.length), place: s.name })} dots={packDots(stores)} closest={11} className="h-[min(30rem,60dvh)] lg:h-[min(38rem,calc(100dvh-7rem))]" places={cities.map(({ city, stores }) => ({
    id: city.slug, at: cityCentroid(city.slug)!, name: city.city, count: stores.length, href: localizedPath(`/${HUB}/${city.slug}`, locale),
  }))} />;

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLd} />
      <ScrollToTop />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className="page-width page-body">
          <Crumbs steps={crumbs.slice(0, -1).map(({ name, href }) => [href, name])} here={s.name} />
          <div className="mt-4 grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-2">
            <div className="min-w-0">
              <h1 className="type-page wrap-break-word">{title}</h1>
              <p className="type-body mt-3 max-w-[60ch] text-muted-foreground">{t("stateAllLead", { count: stores.length, towns: all.length })}</p>
              <NearMe hub={HUB} className="mt-6">{t("nearMeAll")}</NearMe>
              <section className="mt-6">
                <h2 className="sr-only">{t("byCity")}</h2>
                <Finder hub={HUB} states={places} label={t("findTown")} placeholder={t("findTownPlaceholder", { city: towns[0]?.city ?? cityPlaces[0]?.[0] ?? "" })} limit={12}>
                  <div className="mt-4"><StateCities hub={HUB} code={s.code} cities={cityPlaces} hours={hours} counts={counts} /></div>
                </Finder>
              </section>
            </div>
            <div className="[@media(min-height:47rem)]:lg:sticky [@media(min-height:47rem)]:lg:top-20">{map}</div>
          </div>

          {towns.length > 0 && <Fold open={towns.length <= OPEN_UP_TO} title={t("townsIn", { count: towns.length })}>
            <CountLinks className="sm:grid-cols-2 lg:grid-cols-4" links={towns.map(town => ({ href: `/${HUB}/${town.slug}`, name: town.city, count: town.stores.length }))} />
          </Fold>}
          {small.length > 0 && <Fold open={small.length <= OPEN_UP_TO} title={t("smallTowns", { count: small.length })}>
            <StoreLinks stores={small.map(({ town, store }) => ({ store, note: town || store.street }))} />
          </Fold>}
          {local.length > 0 && <Section title={t("localShops")}><StoreRows stores={local} lead="shop" className="grid grid-cols-1 gap-x-10 border-t border-border lg:grid-cols-2" /></Section>}
          {chains.length > 0 && <Section title={t("byChain")}>
            <CountLinks className="border-t border-border sm:border-0" links={chains.map(({ brand, count }) => ({ href: brand.id === "goodwill" ? `/goodwill/state/${s.slug}` : `/${brand.id}#${s.slug}`, name: brand.name, count }))} />
          </Section>}
          {near.length > 0 && <Section title={t("nearStatesAll")}><CountLinks className="border-t border-border sm:border-0" links={near.map(({ state, count }) => ({ href: `/${HUB}/state/${state.slug}`, name: state.name, count }))} /></Section>}
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
