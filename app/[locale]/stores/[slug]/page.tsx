import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ExternalLink, Navigation, Phone } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { JsonLd } from "@/components/json-ld";
import { ReportListing } from "@/components/report-listing";
import { ScoreDetails } from "@/components/score-details";
import { ClosedNotice } from "@/components/store-page/closed-notice";
import { GooglePanel } from "@/components/store-page/google-panel";
import { HoursChart } from "@/components/store-page/hours-chart";
import { OpenStatus } from "@/components/store-page/open-status";
import { getBrand, storeBrandId } from "@/lib/brands";
import { directionsUrl, formatCurrency, formatDistance, formatPercent, formatPhone, mapsPlaceUrl, safeWebsiteUrl, telUrl } from "@/lib/format";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { localizedPath } from "@/i18n/routing";
import { storeHref, storeLabel, storeSlug } from "@/lib/store-link";
import { cityPageFor, closedStoresWithPages, storeBySlug, storeServices, storesNearby, storesWithPages } from "@/lib/store-pages";
import { storeSchema } from "@/lib/store-schema";
import { cn } from "@/lib/utils";

type Params = { slug: string; locale: string };

export const dynamicParams = false;

export function generateStaticParams() {
  return [...storesWithPages(), ...closedStoresWithPages()].map(store => ({ slug: storeSlug(store) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale } = await params;
  const store = storeBySlug(slug);
  if (!store) notFound();
  const t = await getTranslations({ locale, namespace: "store" });
  const label = storeLabel(store);
  if (store.closure) {
    const values = { store: label, place: [store.street, store.locality].filter(Boolean).join(", ") };
    const gone = store.closure === "permanent";
    // A store that is gone leaves search engines. Its page stays for people who follow an old link.
    return pageMetadata(t(gone ? "closedTitle" : "pausedTitle", values), t(gone ? "closedDescription" : "pausedDescription", values), `/stores/${slug}`, !gone, locale, `/stores/${slug}.md`);
  }
  const title = t(store.phone ? "title" : "titleNoPhone", { store: label, place: [store.street, store.locality].filter(Boolean).join(", ") });
  const description = t(store.phone ? "description" : "descriptionNoPhone", { store: label, place: [store.street, store.locality, store.region].filter(Boolean).join(", ") });
  return pageMetadata(title, description, `/stores/${slug}`, true, locale, `/stores/${slug}.md`);
}

export default async function StorePage({ params }: { params: Promise<Params> }) {
  const { slug, locale } = await params;
  const store = storeBySlug(slug);
  if (!store) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "ui" });
  const pages = await getTranslations({ locale, namespace: "pages" });
  const page = await getTranslations({ locale, namespace: "store" });

  const brandId = storeBrandId(store);
  const brand = brandId ? getBrand(brandId) : undefined;
  const city = cityPageFor(store);
  const website = safeWebsiteUrl(store.website);
  const services = storeServices(store);
  const label = storeLabel(store);
  // The sentence around it ends with its own full stop.
  const operator = store.sourceTags?.operator?.replace(/\.$/, "");
  const shopAndDonations = services.retail && services.donations;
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
  const gone = store.closure === "permanent";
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
          { "@type": "BreadcrumbList", itemListElement: [...crumbs, { name: store.street ?? label, href: `/stores/${slug}` }].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: SITE_URL + (crumb.href === "/" && locale === "en" ? "" : localizedPath(crumb.href, locale)) })) },
          storeSchema(store.closure ? { ...store, openingHours: undefined } : store, store.locality ? `${label}, ${store.locality}` : label),
        ],
      }} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        {store.closure && <ClosedNotice closure={store.closure} title={page(gone ? "closedForGood" : "closedForNow")} note={page(gone ? nearby.length > 0 ? "closedForGoodNearby" : "closedForGoodNote" : store.phone ? "closedForNowCall" : "closedForNowNote")} />}
        <div className="site-gutter mx-auto max-w-5xl py-6 sm:py-10">
          <nav aria-label={pages("breadcrumb")} className="flex flex-wrap text-[13px] text-muted-foreground">
            {crumbs.map(crumb => <span key={crumb.href}><Link href={crumb.href} className="hover:text-foreground">{crumb.name}</Link><span className="px-1.5" aria-hidden>/</span></span>)}
            <span className="text-foreground" aria-current="page"><bdi dir="ltr">{store.street ?? label}</bdi></span>
          </nav>

          <div className="mt-6 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
            <div>
              <h1 className={cn("text-4xl font-semibold tracking-tight sm:text-5xl sm:leading-[1.05]", gone && "text-muted-foreground")}><bdi>{label}</bdi>{store.street && <span className="block text-muted-foreground"><bdi dir="ltr">{store.street}</bdi></span>}</h1>
              <p className="mt-3 text-lg text-muted-foreground"><bdi dir="ltr">{cityLine}</bdi></p>
              {!store.closure && <div className="mt-5"><OpenStatus hours={store.openingHours} timezone={store.timezone} /></div>}
              <div className="mt-5 flex flex-wrap gap-2">
                {!store.closure && <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-foreground px-6 font-medium text-background hover:bg-foreground/90"><Navigation className="size-4" aria-hidden />{t("directions")}</a>}
                {store.closure && nearby.length > 0 && <a href="#nearby" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-foreground px-6 font-medium text-background hover:bg-foreground/90">{page("seeOpenNearby")}</a>}
                {!gone && store.phone && <a data-store-phone href={telUrl(store.phone)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 font-medium hover:bg-accent"><Phone className="size-4" aria-hidden /><span className="sr-only">{t("call")} </span><bdi dir="ltr">{formatPhone(store.phone)}</bdi></a>}
                {!gone && website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg font-medium text-muted-foreground hover:text-foreground sm:px-4">{t("website")}<ExternalLink className="size-4" aria-hidden /></a>}
              </div>

              {!store.closure && store.openingHours && (
                <section className="mt-12">
                  <h2 className="text-xl font-semibold tracking-tight">{t("hours")}</h2>
                  <div className="mt-3"><HoursChart hours={store.openingHours} timezone={store.timezone} /></div>
                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                    {store.hoursSource === "openstreetmap"
                      ? page.rich("hoursFromMap", { link: chunks => <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{chunks}</a> })
                      : page("hoursFromOperator")}
                  </p>
                </section>
              )}
            </div>

            {!gone && store.googlePlaceId && (
              <section aria-label={page("googleLabel")} className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                <GooglePanel placeId={store.googlePlaceId} mapsUrl={mapsPlaceUrl(store)} />
              </section>
            )}

            <div className="space-y-12">
              {!gone && (operator || shopAndDonations) && (
                <section>
                  <h2 className="text-xl font-semibold tracking-tight">{page("about")}</h2>
                  <p className="mt-3 max-w-prose leading-relaxed text-muted-foreground">
                    {shopAndDonations && <>{page("services", { brand: brand?.name ?? label })} </>}
                    {operator && page.rich("runBy", { operator, name: chunks => <bdi className="text-foreground">{chunks}</bdi> })}
                  </p>
                </section>
              )}
              {!store.closure && hasNeighborhoodBaseline(store.score) && (
                <section>
                  <h2 className="text-xl font-semibold tracking-tight">{page("neighborhood")}</h2>
                  <div className="mt-4 flex items-start gap-5">
                    <ScoreDetails score={store.score} />
                    <p className="max-w-prose leading-relaxed text-muted-foreground">{page("scoreNote")}</p>
                  </div>
                  <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-5">
                    {facts.map(fact => <div key={fact.label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted-foreground">{fact.label}</dt><dd className="tabular text-2xl font-semibold tracking-tight">{fact.value}</dd></div>)}
                  </dl>
                </section>
              )}
            </div>
          </div>

          {nearby.length > 0 && (
            <section id="nearby" className="mt-16 scroll-mt-6">
              <h2 className="text-xl font-semibold tracking-tight">{page("nearby")}</h2>
              <ul className="mt-4 grid gap-x-14 sm:grid-cols-2">
                {nearby.map(other => (
                  <li key={other.id} data-store-id={other.id} className="flex items-center justify-between gap-4 border-t border-border py-4">
                    <div className="min-w-0">
                      <h3 className="font-medium">{storeHref(other, locale) ? <a href={storeHref(other, locale)!} className="underline decoration-border underline-offset-4 hover:decoration-foreground"><bdi>{other.name}</bdi></a> : <bdi>{other.name}</bdi>}</h3>
                      <p className="text-sm text-muted-foreground"><bdi dir="ltr">{[other.street, other.locality].filter(Boolean).join(", ")}</bdi></p>
                      <p className="tabular text-sm text-muted-foreground">{t("away", { distance: formatDistance(other.distanceMiles, locale) })}</p>
                    </div>
                    <a href={directionsUrl(other)} target="_blank" rel="noopener noreferrer" aria-label={`${t("directions")}: ${other.name}, ${other.street ?? other.locality ?? ""}`} className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card hover:bg-accent"><Navigation className="size-4" aria-hidden /></a>
                  </li>
                ))}
              </ul>
              {brand && city && (
                <Link href={`/${brand.id}/${city.slug}`} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
                  {page("allNear", { brand: brand.name, city: city.city })}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
                </Link>
              )}
            </section>
          )}

          <div className="mt-10 flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground"><span>{page("report")}</span><ReportListing storeId={store.id} storeName={store.name} /></div>
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
