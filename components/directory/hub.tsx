import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { CountryMap } from "@/components/dot-map";
import { BRANDS, type StoreBrand } from "@/lib/brands";
import { clockTime } from "@/lib/hours";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BrandMap } from "./brand-map";
import { chainFacts, hubCities, hubStates, hubStores, LOCAL_CITY, localShops, stateOf, statesCovered, topCities } from "./data";
import { Finder } from "./finder";
import { CountLinks, Crumbs, Fold, NearMe, Section } from "./parts";
import { PlaceRow } from "./place-link";
import type { StatePlaces } from "./places";
import { StoreRows } from "./store-rows";
import { COLUMNS, PLACES } from "./styles";

/** Up to this many stores, a hub shows each one instead of sending people to a city first. */
export const EVERY_STORE = 60;

/** The first screen of every hub: what this is, one way to start, and where the stores are. */
export function HubHero({ hub, brand, title, here, states }: { hub: string; brand?: StoreBrand; title: string; here: string; states: readonly StatePlaces[] }) {
  const t = useTranslations("directory");
  const p = useTranslations("pages");
  const locale = useLocale();
  const stores = hubStores(hub), covered = statesCovered(stores), facts = chainFacts(hub);
  const count = formatCount(stores.length, locale);
  const label = brand ? t("mapBrand", { count, brand: brand.name }) : t("mapAll", { count });
  const near = <NearMe hub={hub} variant={brand ? "brand" : "outline"}>{brand ? t("nearMe", { brand: brand.name }) : t("nearMeAll")}</NearMe>;
  const small = stores.length <= EVERY_STORE;
  const finder = !small && <Finder hub={hub} states={states} label={t(brand ? "findOr" : "findCity")} placeholder={t("findPlaceholder")} stateHref={hub === "goodwill" ? "page" : "group"} />;
  return (
    <>
      <Crumbs steps={[["/", p("home")]]} here={here} />
      <div className="mt-4 grid grid-cols-1 items-start gap-x-12 gap-y-8 lg:grid-cols-[5fr_6fr]">
        <div>
          {/* A name with spaces in it stays on one line. */}
          <h1 className="type-page wrap-break-word">{brand ? title.replace("Value Village", "Value\u00a0Village") : title}</h1>
          <p className="type-body mt-3 max-w-[46ch] text-muted-foreground">
            {t("hubLead", { count, n: covered, states: formatCount(covered, locale) })}
            {/* A closed Sunday changes the day someone goes, so it is said before anything else. */}
            {facts.known > 0 && facts.sunday / facts.known < 0.5 && <> {t("leadSunday")}</>}
          </p>
          <div className="mt-6 grid gap-6">{brand ? <><div>{near}</div>{small ? <JumpToState states={states} /> : finder}</> : <>{finder}<div>{near}</div></>}</div>
        </div>
        {stores.length > 1000 ? <CountryMap stores={stores} label={label} /> : <BrandMap stores={stores} others={hubStores("thrift-stores")} label={label} note={t("mapOthers")} />}
      </div>
    </>
  );
}

/** On a hub that lists every store: the way to one state's stores further down. */
function JumpToState({ states }: { states: readonly StatePlaces[] }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  return (
    <nav aria-label={t("pickState")}>
      <p className="font-medium">{t("pickState")}</p>
      <ul className="mt-1 flex flex-wrap gap-x-5">
        {states.filter(({ count }) => count).map(({ code, slug, name, count }) => (
          <li key={code}><Link href={`#${slug}`} prefetch={false} className="group inline-flex min-h-11 items-center gap-1.5 active:bg-track sm:pointer-fine:min-h-9"><bdi className="underline decoration-border underline-offset-4 group-hover:decoration-current">{name}</bdi><span className="tabular type-support text-muted-foreground">{formatCount(count, locale)}</span></Link></li>
        ))}
      </ul>
    </nav>
  );
}

export function TopCities({ hub, limit = 12 }: { hub: string; limit?: number }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const cities = topCities(hub, limit);
  return (
    <Section title={t("topCities")} note={t("countNote", { miles: formatCount(cities[0]?.city.radiusMiles ?? 15, locale) })}>
      <CountLinks className="border-t border-border sm:border-0" links={cities.map(({ city, stores }) => ({ href: `/${hub}/${city.slug}`, name: `${city.city}, ${city.state}`, count: stores.length }))} />
    </Section>
  );
}

/** A chain small enough to read whole: every store, state by state, then the cities it can be reached from. */
export function EveryStore({ hub }: { hub: string }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const stores = hubStores(hub);
  const states = hubStates(hub, locale);
  const sorted = states.flatMap(({ code }) => stores.filter(store => stateOf(store) === code)
    .sort((a, b) => (a.locality ?? "").localeCompare(b.locality ?? "") || (a.street ?? "").localeCompare(b.street ?? "")));
  const cities = states.flatMap(({ code, places }) => places.filter(place => !place[2]).map(place => ({ code, place })));
  const miles = formatCount(hubCities(hub)[0]?.city.radiusMiles ?? 15, locale);
  return (
    <>
      <Section title={t("everyStore", { n: stores.length, count: formatCount(stores.length, locale) })}>
        <StoreRows stores={sorted} lead="town" anchors={Object.fromEntries(states.map(({ code, slug }) => [code, slug]))} className="grid grid-cols-1 gap-x-10 border-t border-border sm:grid-cols-2 lg:grid-cols-3" />
      </Section>
      <Fold title={t("nearCities", { n: cities.length, count: formatCount(cities.length, locale), miles })} note={t("countNote", { miles })}>
        <ul className={cn(PLACES, COLUMNS)}>{cities.map(({ code, place }) => <PlaceRow key={`${place[0]} ${code}`} place={place} code={code} hub={hub} state />)}</ul>
      </Fold>
    </>
  );
}

/** What we hold about a chain, and nothing we would have to take on trust. */
export function AboutChain({ hub, brand }: { hub: string; brand: StoreBrand }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const n = (value: number) => formatCount(value, locale);
  const { total, known, sunday, weekday, outlets, scopes, names } = chainFacts(hub);
  const facts: [string, string][] = [
    ...(names.length > 1 ? [[t("factNames"), new Intl.ListFormat(locale, { type: "unit" }).format(names.map(([name, count]) => `${name} ${n(count)}`))] as [string, string]] : []),
    ...(scopes.length === 1 ? [[t("factSells"), t(scopes[0])] as [string, string]] : []),
    ...(weekday?.length ? [[t("factHours"), weekday.map(([open, close]) => `${clockTime(open, locale)}–${clockTime(close, locale)}`).join(", ")] as [string, string]] : []),
    ...(known ? [[t("factSunday"), sunday === known ? t("factSundayAll", { known: n(known) }) : t("factSundayValue", { open: n(sunday), known: n(known) })] as [string, string]] : []),
    ...(outlets > 1 ? [[t("factOutlets"), t("factOutletsValue", { count: n(outlets), total: n(total) })] as [string, string]] : []),
  ];
  return (
    <Section title={t("about", { brand: brand.name })}>
      <div className="grid gap-x-12 gap-y-6 lg:grid-cols-2">
        <div>
          <p className="type-body max-w-[60ch]">{t(`brandIntro_${brand.id}`)}</p>
          <a href={brand.website} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t("officialLocator", { brand: brand.name })}</a>
        </div>
        <dl className="border-t border-border">
          {facts.map(([name, value]) => <div key={name} className="flex flex-wrap justify-between gap-x-6 border-b border-border py-3"><dt className="text-muted-foreground">{name}</dt><dd className="tabular font-medium"><bdi>{value}</bdi></dd></div>)}
        </dl>
      </div>
    </Section>
  );
}

/** The other ways into the same list: each chain, everything together, and the shops of no chain. */
export function OtherChains({ hub }: { hub: string }) {
  const t = useTranslations("directory");
  const locals = localShops().length;
  return (
    <Section title={t(hub === "thrift-stores" ? "browseBrands" : "otherChains")}>
      <CountLinks className="border-t border-border sm:border-0" links={[
        ...(hub === "thrift-stores" ? [] : [{ href: "/thrift-stores", name: t("allStores"), count: hubStores("thrift-stores").length }]),
        ...BRANDS.filter(brand => brand.id !== hub).map(brand => ({ href: `/${brand.id}`, name: brand.name, count: hubStores(brand.id).length })),
        ...(locals && hub !== "thrift-stores" ? [{ href: `/independent-thrift-stores/${LOCAL_CITY.slug}`, name: t("localIn", { city: LOCAL_CITY.city }), count: locals }] : []),
      ]} />
    </Section>
  );
}
