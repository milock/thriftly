import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ExternalLink, Navigation, Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { JsonLd } from "@/components/json-ld";
import { ReportListing } from "@/components/report-listing";
import { ScoreDetails } from "@/components/score-details";
import { GooglePanel } from "@/components/store-page/google-panel";
import { HoursChart } from "@/components/store-page/hours-chart";
import { OpenStatus } from "@/components/store-page/open-status";
import { getBrand, storeBrandId } from "@/lib/brands";
import { directionsUrl, formatCurrency, formatDistance, formatPercent, formatPhone, mapsPlaceUrl, safeWebsiteUrl, telUrl } from "@/lib/format";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { cityPageFor, storeBySlug, storeServices, storeSlug, storesNearby, storesWithPages } from "@/lib/store-pages";
import { storeSchema } from "@/lib/store-schema";

type Params = { slug: string; locale: string };

export const dynamicParams = false;

// English only while the design is in review. Other languages get the normal 404.
export function generateStaticParams({ params }: { params: { locale: string } }) {
  return params.locale === "en" ? storesWithPages().map(store => ({ slug: storeSlug(store) })) : [];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale } = await params;
  const store = storeBySlug(slug);
  if (!store) notFound();
  const place = [store.street, store.locality].filter(Boolean).join(", ");
  const title = `${store.name} at ${place}: ${store.openingHours ? "hours, phone & directions" : "phone & directions"}`;
  const description = `${store.openingHours ? "Opening hours, phone number" : "Phone number"} and directions for the ${store.name} store at ${[place, store.region].filter(Boolean).join(", ")}, with other thrift stores nearby.`;
  return pageMetadata(title, description, `/stores/${slug}`, false, locale);
}

export default async function StorePage({ params }: { params: Promise<Params> }) {
  const { slug, locale } = await params;
  const store = storeBySlug(slug);
  if (!store) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "ui" });
  const pages = await getTranslations({ locale, namespace: "pages" });

  const brandId = storeBrandId(store);
  const brand = brandId ? getBrand(brandId) : undefined;
  const city = cityPageFor(store);
  const website = safeWebsiteUrl(store.website);
  const services = storeServices(store);
  const operator = store.sourceTags?.operator;
  const nearby = storesNearby(store);
  const postcode = store.sourceTags?.["addr:postcode"];
  const cityLine = [store.locality, [store.region, postcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const { factors } = store.score;
  const facts = [
    { label: t("medianHouseholdIncome"), value: formatCurrency(factors.medianHouseholdIncome.value, { locale }) },
    { label: t("medianHomeValue"), value: formatCurrency(factors.medianHomeValue.value, { locale }) },
    { label: t("medianGrossRent"), value: t("monthly", { amount: formatCurrency(factors.medianGrossRent.value, { locale }) }) },
    { label: t("pctBachelorsPlus"), value: formatPercent(factors.pctBachelorsPlus.value, locale) },
  ];
  const crumbs = [
    { name: pages("home"), href: "/" },
    ...(brand ? [{ name: brand.name, href: `/${brand.id}` }] : []),
    ...(brand && city ? [{ name: `${city.city}, ${city.state}`, href: `/${brand.id}/${city.slug}` }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "BreadcrumbList", itemListElement: [...crumbs, { name: store.street ?? store.name, href: `/stores/${slug}` }].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: SITE_URL + (crumb.href === "/" ? "" : crumb.href) })) },
          storeSchema(store, store.locality ? `${store.name}, ${store.locality}` : store.name),
        ],
      }} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className="site-gutter mx-auto max-w-5xl py-6 sm:py-10">
          <nav aria-label={pages("breadcrumb")} className="flex flex-wrap text-[13px] text-muted-foreground">
            {crumbs.map(crumb => <span key={crumb.href}><Link href={crumb.href} className="hover:text-foreground">{crumb.name}</Link><span className="px-1.5" aria-hidden>/</span></span>)}
            <span className="text-foreground" aria-current="page">{store.street ?? store.name}</span>
          </nav>

          <div className="mt-6 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <div>
              <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl sm:leading-[1.05]"><bdi>{store.name}</bdi>{store.street && <span className="block text-muted-foreground"><bdi dir="ltr">{store.street}</bdi></span>}</h1>
              <p className="mt-3 text-lg text-muted-foreground"><bdi dir="ltr">{cityLine}</bdi></p>
              <div className="mt-5"><OpenStatus hours={store.openingHours} timezone={store.timezone} /></div>
              <div className="mt-5 flex flex-wrap gap-2">
                <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-foreground px-6 font-medium text-background hover:bg-foreground/90"><Navigation className="size-4" aria-hidden />{t("directions")}</a>
                {store.phone && <a data-store-phone href={telUrl(store.phone)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 font-medium hover:bg-accent"><Phone className="size-4" aria-hidden /><span className="sr-only">{t("call")} </span><bdi dir="ltr">{formatPhone(store.phone)}</bdi></a>}
                {website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 font-medium text-muted-foreground hover:text-foreground">{t("website")}<ExternalLink className="size-4" aria-hidden /></a>}
              </div>

              {store.openingHours && (
                <section className="mt-12">
                  <h2 className="text-xl font-semibold tracking-tight">{t("hours")}</h2>
                  <div className="mt-3"><HoursChart hours={store.openingHours} timezone={store.timezone} /></div>
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    {store.hoursSource === "openstreetmap"
                      ? <>Mapped by <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>. Call ahead around holidays.</>
                      : "Published by the store’s operator. Call ahead around holidays."}
                  </p>
                </section>
              )}
            </div>

            {store.googlePlaceId && (
              <section aria-label="Photos and reviews from Google" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                <GooglePanel placeId={store.googlePlaceId} mapsUrl={mapsPlaceUrl(store)} />
              </section>
            )}

            <div className="space-y-12">
              {(operator || services.donations) && (
                <section>
                  <h2 className="text-xl font-semibold tracking-tight">About this store</h2>
                  <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground">
                    {services.donations && services.retail && <>{brand?.name ?? store.name}’s store locator lists this address as both a shop and a donation center. </>}
                    {operator && <>It’s run by <bdi className="text-foreground">{operator}</bdi>{operator.endsWith(".") ? "" : "."}</>}
                  </p>
                </section>
              )}
              {hasNeighborhoodBaseline(store.score) && (
                <section>
                  <h2 className="text-xl font-semibold tracking-tight">The neighborhood</h2>
                  <div className="mt-4 flex items-start gap-5">
                    <ScoreDetails score={store.score} />
                    <p className="max-w-prose leading-relaxed text-muted-foreground">The Visit score sums up the area around the store, using Census and walkability data. It can’t tell you what’s on the racks today.</p>
                  </div>
                  <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-5">
                    {facts.map(fact => <div key={fact.label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted-foreground">{fact.label}</dt><dd className="tabular text-2xl font-semibold tracking-tight">{fact.value}</dd></div>)}
                  </dl>
                </section>
              )}
            </div>
          </div>

          {nearby.length > 0 && (
            <section className="mt-16">
              <h2 className="text-xl font-semibold tracking-tight">More thrift stores nearby</h2>
              <ul className="mt-4 grid gap-x-14 sm:grid-cols-2">
                {nearby.map(other => (
                  <li key={other.id} data-store-id={other.id} className="flex items-center justify-between gap-4 border-t border-border py-4">
                    <div className="min-w-0">
                      <h3 className="font-medium"><bdi>{other.name}</bdi></h3>
                      <p className="text-sm text-muted-foreground"><bdi dir="ltr">{[other.street, other.locality].filter(Boolean).join(", ")}</bdi></p>
                      <p className="tabular text-sm text-muted-foreground">{t("away", { distance: formatDistance(other.distanceMiles, locale) })}</p>
                    </div>
                    <a href={directionsUrl(other)} target="_blank" rel="noopener noreferrer" aria-label={`${t("directions")}: ${other.name}, ${other.street ?? other.locality ?? ""}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card hover:bg-accent"><Navigation className="size-4" aria-hidden /></a>
                  </li>
                ))}
              </ul>
              {brand && city && (
                <Link href={`/${brand.id}/${city.slug}`} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
                  All {brand.name} stores near {city.city}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
                </Link>
              )}
            </section>
          )}

          <div className="mt-10 flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground"><span>Wrong or out of date? Report it.</span><ReportListing storeId={store.id} storeName={store.name} /></div>
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
