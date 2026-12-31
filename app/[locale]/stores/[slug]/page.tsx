import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ChevronDown, ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { AreaMap } from "@/components/dot-map";
import { JsonLd } from "@/components/json-ld";
import { ReportListing } from "@/components/report-listing";
import { ClosedNotice } from "@/components/store-page/closed-notice";
import { GooglePanel } from "@/components/store-page/google-panel";
import { Section, StoreActions, StoreHeading, StoreHero } from "@/components/store-page/hero";
import { HoursChart } from "@/components/store-page/hours-chart";
import { ListingStatus } from "@/components/store-page/listing-status";
import { LocalMark } from "@/components/store-page/local-mark";
import { NearbyRows } from "@/components/store-page/nearby-rows";
import { getBrand, storeBrandId } from "@/lib/brands";
import { directionsUrl, formatCount, formatCurrency, formatPercent, formatWholeMiles, prettyDomain, safeWebsiteUrl } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { streetName } from "@/lib/listed-store";
import { CATCHMENT_RADIUS_MILES } from "@/lib/reference-ranges";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { localizedPath } from "@/i18n/routing";
import { documentedDepartments } from "@/lib/store-evidence";
import { storeHref, storeLabel, storeSlug } from "@/lib/store-link";
import { cityPageFor, closedStoresWithPages, independentCityFor, isIndexed, isLocalShop, storeBySlug, storeServices, storesNearby, storesWithPages } from "@/lib/store-pages";
import { storeSchema } from "@/lib/store-schema";
import { cn } from "@/lib/utils";

type Params = { slug: string; locale: string };

// Stores with hours are built with the site. The rest, whose hours nobody lists, are built on
// their first visit and stay out of search results (lib/store-pages.ts).
export function generateStaticParams() {
  return [...storesWithPages(), ...closedStoresWithPages()].map(store => ({ slug: storeSlug(store) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale } = await params;
  const store = storeBySlug(slug);
  setRequestLocale(locale);
  if (!store) notFound();
  const t = await getTranslations({ locale, namespace: "store" });
  const hours = parseHours(store.openingHours) !== null, phone = !!store.phone;
  const values = { store: storeLabel(store), place: [store.street, store.locality].filter(Boolean).join(", ") };
  const wide = { ...values, place: [store.street, store.locality, store.region].filter(Boolean).join(", ") };
  // Each says only what the page has.
  const [title, description] = store.closure === "permanent" ? [t("closedTitle", values), t("closedDescription", values)]
    : store.closure ? [t("pausedTitle", values), t("pausedDescription", values)]
    : hours ? [t(phone ? "title" : "titleNoPhone", values), t(phone ? "description" : "descriptionNoPhone", wide)]
    : [t(phone ? "titlePhone" : "titleAddress", values), t(phone ? "descriptionPhone" : "descriptionAddress", wide)];
  const full = [description, storesNearby(store).length > 0 && t("descriptionNearby")].filter(Boolean).join(locale.startsWith("zh") ? "" : " ");
  // A store that is gone leaves search engines. Its page stays for people who follow an old link.
  return pageMetadata(title, full, `/stores/${slug}`, isIndexed(store), locale, `/stores/${slug}.md`);
}

export default async function StorePage({ params }: { params: Promise<Params> }) {
  const { slug, locale } = await params;
  const store = storeBySlug(slug);
  setRequestLocale(locale);
  if (!store) notFound();
  const t = await getTranslations({ locale, namespace: "ui" });
  const pages = await getTranslations({ locale, namespace: "pages" });
  const directory = await getTranslations({ locale, namespace: "directory" });
  const listing = await getTranslations({ locale, namespace: "listing" });
  const page = await getTranslations({ locale, namespace: "store" });

  const brandId = storeBrandId(store);
  const brand = brandId ? getBrand(brandId) : undefined;
  const city = cityPageFor(store), independentCity = independentCityFor(store);
  const label = storeLabel(store);
  const local = isLocalShop(store);
  const street = streetName(store.street);
  const address = [store.street, store.locality, [store.region, store.sourceTags?.["addr:postcode"]].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const closed = !!store.closure, gone = store.closure === "permanent";
  const hasHours = !closed && parseHours(store.openingHours) !== null;
  const phone = gone ? undefined : store.phone, website = gone ? null : safeWebsiteUrl(store.website);

  const nearby = storesNearby(store);
  // One neighbor is not a map. A neighbor a few steps away needs the room the street's name would take.
  const miles = nearby.map(other => other.distanceMiles);
  const crowded = Math.min(...miles) < Math.max(...miles) * 0.12;
  const map = nearby.length >= 2 && (
    <AreaMap
      label={page("mapLabel", { count: formatCount(nearby.length, locale) })}
      center={store.location}
      centerName={crowded ? undefined : street}
      // Beside the name it is no taller than the name, address and buttons need.
      aspect={hasHours ? 4 / 3 : 8 / 5}
      markers={nearby.map((other, i) => ({
        id: other.id, location: other.location, number: i + 1,
        label: `${formatCount(i + 1, locale)}. ${[storeLabel(other), other.street].filter(Boolean).join(", ")}`,
        href: storeHref(other, locale) ?? undefined, hours: other.openingHours, timezone: other.timezone,
      }))}
    />
  );

  const services = storeServices(store);
  const shopAndDonations = !closed && !!brand && services.retail && services.donations;
  // The sentence around it ends with its own full stop.
  const operator = gone ? undefined : store.sourceTags?.operator?.replace(/\.$/, "");
  const departments = gone ? [] : documentedDepartments(store).map(item => listing(item).toLocaleLowerCase(locale));
  const about = !!(shopAndDonations || operator || website || departments.length);

  const { factors } = store.score;
  const hasArea = !closed && hasNeighborhoodBaseline(store.score);
  const income = factors.medianHouseholdIncome.value, home = factors.medianHomeValue.value;
  // Arabic text would otherwise turn "US$" around.
  const money = (value: number) => locale === "ar" ? `\u2066${formatCurrency(value, { locale })}\u2069` : formatCurrency(value, { locale });
  const rounded = (value: number, step: number) => money(Math.round(value / step) * step);
  const figures = [
    { label: t("medianHouseholdIncome"), value: income === null ? null : money(income) },
    { label: t("medianHomeValue"), value: home === null ? null : money(home) },
    { label: t("medianGrossRent"), value: factors.medianGrossRent.value === null ? null : t("monthly", { amount: money(factors.medianGrossRent.value) }) },
    { label: t("pctBachelorsPlus"), value: factors.pctBachelorsPlus.value === null ? null : formatPercent(factors.pctBachelorsPlus.value, locale) },
    { label: t("score"), value: `${formatCount(Math.round(store.score.total), locale)}/${formatCount(100, locale)}` },
  ].filter(figure => figure.value !== null);

  const checked = store.provenance?.sourceUpdatedAt ?? store.provenance?.fetchedAt;
  const date = checked && new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC", numberingSystem: locale === "ar" ? "arab" : "latn" }).format(new Date(checked));

  // Chinese sentences follow each other without a space.
  const gap = locale.startsWith("zh") ? "" : " ";

  const crumbs = [
    { name: pages("home"), href: "/" },
    ...(brand ? [{ name: brand.name, href: `/${brand.id}` }] : []),
    ...(brand && city ? [{ name: `${city.city}, ${city.state}`, href: `/${brand.id}/${city.slug}` }] : []),
    ...(independentCity ? [{ name: directory("independentCityTitle", { place: independentCity.city }), href: `/independent-thrift-stores/${independentCity.slug}` }] : []),
  ];
  const here = local ? label : store.street ?? label;
  const allLike = brand && city ? { href: `/${brand.id}/${city.slug}`, text: page("allNear", { brand: brand.name, city: city.city }) }
    : independentCity ? { href: `/independent-thrift-stores/${independentCity.slug}`, text: directory("independentCityTitle", { place: independentCity.city }) } : null;

  // A list of chain stores repeats a few names. The street tells them apart, so it leads, as it does on city pages. The town is named only where it is another one.
  const rowText = (other: typeof nearby[number]) => {
    const name = storeLabel(other), lead = isLocalShop(other) || !other.street ? name : other.street, rest = lead === name ? other.street : name;
    const town = other.locality === store.locality ? undefined : other.locality;
    return { name: lead, place: (rest || town) && <>{rest && <span className="text-foreground">{rest}</span>}{rest && town && ", "}{town}</> };
  };
  const nearbyStores = (nearby.length > 0 || allLike) && (
    <div id="nearby" className="mt-14 scroll-mt-20 lg:mt-20">
      {nearby.length > 0 && (
        <Section title={page("nearby")}>
          {/* With no hours to show, the map is already at the top of the page. */}
          <div className={cn("grid gap-x-12 gap-y-4", hasHours && map && "mt-5 lg:grid-cols-2")}>
            {hasHours && map}
            <NearbyRows
              showUnknown
              className={hasHours && map ? "content-start lg:-mt-2.5" : "sm:grid-cols-2"}
              rows={nearby.map((other, i) => ({
                id: other.id, ...rowText(other), miles: other.distanceMiles, local: isLocalShop(other),
                href: storeHref(other, locale), directions: directionsUrl(other), number: map ? i + 1 : undefined, hours: other.openingHours, timezone: other.timezone,
              }))}
            />
          </div>
        </Section>
      )}
      {allLike && <p className="mt-4"><Link href={allLike.href} className="inline-block py-2.5 font-medium underline decoration-foreground/25 underline-offset-4 hover:decoration-current">{allLike.text}<ArrowRight className="ms-1.5 inline size-4 align-[-0.125em] rtl:rotate-180" aria-hidden /></Link></p>}
    </div>
  );

  // With no hours, map or photo, what is known about the store sits beside its name instead of leaving half a desktop empty.
  const beside = !closed && !hasHours && !map;
  const details = (hasArea || about) && (
    <div className={cn("grid gap-x-12 gap-y-12", hasArea && about && !beside && "lg:grid-cols-2", !(hasArea && about) && "max-w-prose")}>
      {about && (
        <Section title={page("about")}>
          {(shopAndDonations || operator || departments.length > 0) && <p className="mt-3 max-w-prose text-pretty text-[1.0625rem] leading-relaxed">
            {departments.length > 0 && <>{page("sells", { items: new Intl.ListFormat(locale).format(departments) })}{gap}</>}
            {shopAndDonations && <>{page("services", { brand: brand!.name })}{gap}</>}
            {operator && page.rich("runBy", { operator, name: chunks => <bdi>{chunks}</bdi> })}
          </p>}
          {website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 max-w-full items-center gap-1.5 text-[0.9375rem] font-medium underline decoration-foreground/25 underline-offset-4 hover:decoration-current"><span className="sr-only">{t("website")}: </span><bdi dir="ltr" className="[overflow-wrap:anywhere]">{prettyDomain(website)}</bdi><ExternalLink className="size-4 shrink-0" aria-hidden /></a>}
        </Section>
      )}
      {hasArea && (
        <Section title={page("neighborhood")}>
          <p className="mt-3 max-w-prose text-pretty text-[1.0625rem] leading-relaxed">
            {income === null ? page("scoreNote") : home === null ? page("areaIncome", { income: rounded(income, 1000) }) : page("areaBoth", { income: rounded(income, 1000), home: rounded(home, 10_000) })}
          </p>
          <details className="group mt-1 max-w-prose">
            <summary className="inline-block cursor-pointer list-none py-[0.6875rem] text-[0.9375rem] font-medium underline decoration-foreground/25 underline-offset-4 hover:decoration-current [&::-webkit-details-marker]:hidden">
              {page("areaFigures")}<ChevronDown className="ms-1.5 inline size-4 align-[-0.125em] transition-transform duration-base group-open:rotate-180" aria-hidden />
            </summary>
            <dl className="mt-2 text-[0.9375rem]">
              {figures.map(figure => <div key={figure.label} className="flex flex-wrap justify-between gap-x-6 border-t border-border py-2.5"><dt>{figure.label}</dt><dd className="tabular font-medium">{figure.value}</dd></div>)}
            </dl>
            <p className="type-support border-t border-border pt-3 text-muted-foreground">
              {page("areaSource", { distance: formatWholeMiles(CATCHMENT_RADIUS_MILES, locale) })}{gap}{income !== null && <>{page("scoreNote")}{gap}</>}<Link href="/how-we-score" className="underline underline-offset-2 hover:text-foreground">{t("howScoreStores")}</Link>
            </p>
          </details>
        </Section>
      )}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "BreadcrumbList", itemListElement: [...crumbs, { name: here, href: `/stores/${slug}` }].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: SITE_URL + (crumb.href === "/" && locale === "en" ? "" : localizedPath(crumb.href, locale)) })) },
          storeSchema(closed ? { ...store, openingHours: undefined } : store, store.locality ? `${label}, ${store.locality}` : label),
        ],
      }} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        {store.closure && <ClosedNotice closure={store.closure} title={page(gone ? "closedForGood" : "closedForNow")} note={page(gone ? nearby.length > 0 ? "closedForGoodNearby" : "closedForGoodNote" : store.phone ? "closedForNowCall" : "closedForNowNote")} />}
        <article className="page-width pt-5 pb-16 sm:pt-8">
          <nav aria-label={pages("breadcrumb")} className="type-support text-muted-foreground">
            {crumbs.map((crumb, i) => <span key={crumb.href}><Link href={crumb.href} className="py-[13px] hover:text-foreground"><bdi>{crumb.name}</bdi></Link><span className={cn("px-1.5", i === crumbs.length - 1 && "max-sm:hidden")} aria-hidden>/</span></span>)}
            {/* On a phone the name right below says it. */}
            <span className="text-foreground max-sm:hidden" aria-current="page"><bdi>{here}</bdi></span>
          </nav>

          <div className="mt-6 lg:mt-10">
            {/* A photo goes in `media` when the data has one. Until then the week's hours take its side, and without hours the map does. */}
            <StoreHero side={hasHours
              ? <Section title={t("hours")} className="max-lg:mt-5"><div className="mt-3"><HoursChart hours={store.openingHours} timezone={store.timezone} /></div></Section>
              : map || (beside && details && <div className="max-lg:mt-7">{details}</div>)}>
              <StoreHeading name={label} place={local ? undefined : street} gone={gone} />
              {!closed && <ListingStatus hours={store.openingHours} timezone={store.timezone} canAsk={!!(phone || website)} className="mt-4" />}
              <p className="mt-3 text-lg"><bdi dir="ltr">{address}</bdi></p>
              {local && !gone && <LocalMark className="mt-1 text-lg">{page("localShopLong")}</LocalMark>}
              <StoreActions closed={closed} directions={directionsUrl(store)} phone={phone} hasNearby={nearby.length > 0} className="mt-6" />
            </StoreHero>
          </div>

          {closed && nearbyStores}

          {details && !beside && <div className="mt-14 lg:mt-20">{details}</div>}

          {!closed && nearbyStores}
          {!gone && store.googlePlaceId && <GooglePanel placeId={store.googlePlaceId} className="mt-14 lg:mt-20" />}

          <footer className="type-support mt-14 max-w-prose text-muted-foreground lg:mt-20">
            <p>
              {hasHours && <>{store.hoursSource === "openstreetmap"
                ? page.rich("sourceHoursMap", { link: chunks => <a className="underline underline-offset-2 hover:text-foreground" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{chunks}</a> })
                : page("sourceHoursOperator")}{gap}</>}
              {date && (brand ? page("sourceLocator", { brand: brand.name, date }) : page("sourceWebsite", { date }))}
            </p>
            <div className="flex flex-wrap items-center gap-x-1"><span>{page("report")}</span><ReportListing storeId={store.id} storeName={store.name} /></div>
          </footer>
        </article>
      </main>
      <CityFooter />
    </div>
  );
}
