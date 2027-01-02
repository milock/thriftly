import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ExternalLink, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { localizedPath } from "@/i18n/routing";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { JsonLd } from "@/components/json-ld";
import { ReportListing } from "@/components/report-listing";
import { StarBars, TopicBars } from "@/components/store-page/bars";
import { ClosedNotice } from "@/components/store-page/closed-notice";
import { Section, StoreActions, StoreHeading, StoreHero } from "@/components/store-page/hero";
import { HoursChart } from "@/components/store-page/hours-chart";
import { ListingStatus, NearbyStatus } from "@/components/store-page/listing-status";
import { LocalMark } from "@/components/store-page/local-mark";
import { NearbyRows } from "@/components/store-page/nearby-rows";
import { StreetMap } from "@/components/street-map";
import { StorePhoto } from "@/components/store-page/store-photo";
import { ScoreParts, ScoreTile } from "@/components/thrift-score";
import { getBrand, storeBrandId } from "@/lib/brands";
import { directionsUrl, formatCount, formatDistance, prettyDomain, safeWebsiteUrl } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { streetName } from "@/lib/listed-store";
import { movedPage, storeDetail } from "@/lib/locate";
import { googleReviewsUrl, yelpUrl } from "@/lib/review-profiles";
import { prerendered } from "@/lib/prerender";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { MIN_RATINGS, type SiteRating } from "@/lib/store-score";
import { starCounts, topTopics, visitFacts } from "@/lib/store-facts";
import { storeHref, storeLabel, storeSlug } from "@/lib/store-link";
import { cityPageFor, independentCityFor, isIndexed, popularStores, storeBySlug, storesNearby } from "@/lib/store-pages";
import { storeWhere } from "@/lib/store-name";
import { PHOTO_SIZE, storePhoto } from "@/lib/store-photo";
import { areaOfStore } from "@/lib/areas";
import { STATES } from "@/lib/cities";
import { storeDate } from "@/lib/sitemap";
import { hasTownPage, townOf } from "@/lib/towns";
import { storeSchema } from "@/lib/store-schema";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";

type Params = { slug: string; locale: string };

/** The stores most people look for are made with the site. Every other page is made on its first visit and kept. Other languages have their own route (../../translated/stores). */
export function generateStaticParams() {
  return prerendered(popularStores().map(store => ({ locale: "en", slug: storeSlug(store) })));
}

/** The store at this address. An address whose store turned out to be another one leads there. */
function findStore(slug: string, locale: string): ScoredStore {
  const store = storeBySlug(slug), moved = store ? undefined : movedPage(slug);
  if (moved) permanentRedirect(localizedPath(`/stores/${moved}`, locale));
  return store ?? notFound();
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const store = findStore(slug, locale);
  const t = await getTranslations({ locale, namespace: "store" }), values = { store: storeLabel(store), place: [store.street, store.locality].filter(Boolean).join(", ") };
  // An open store's words come from lib/page-words.ts.
  const [title, description] = store.closure === "permanent" ? [t("closedTitle", values), t("closedDescription", values)]
    : store.closure ? [t("pausedTitle", values), t("pausedDescription", values)] : [values.store, values.place];
  // A store that is gone leaves search engines. Its page stays for people who follow an old link.
  return pageMetadata(title, description, `/stores/${slug}`, isIndexed(store), locale, `/stores/${slug}.md`);
}

export default async function StorePage({ params }: { params: Promise<Params> }) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  const store = findStore(slug, locale);
  const t = await getTranslations({ locale, namespace: "ui" });
  const pages = await getTranslations({ locale, namespace: "pages" });
  const directory = await getTranslations({ locale, namespace: "directory" });
  const page = await getTranslations({ locale, namespace: "store" });
  const x = await getTranslations({ locale, namespace: "thrift" });
  const detail = storeDetail(store.id);
  const count = (value: number) => formatCount(value, locale);

  const brandId = storeBrandId(store), brand = brandId ? getBrand(brandId) : undefined;
  const label = storeLabel(store), street = streetName(store.street), local = !!store.local;
  const address = [store.street, store.locality, [store.region, store.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const closed = !!store.closure, gone = store.closure === "permanent";
  const hasHours = !closed && parseHours(store.openingHours) !== null;
  const phone = gone ? undefined : store.phone, website = gone ? null : safeWebsiteUrl(store.website);
  // The written descriptions are in English, so only the English page has them.
  const text = gone || locale !== "en" ? undefined : detail.text;

  const nearby = storesNearby(store);
  // Cards need pictures. With fewer than three, every shop goes in one list and local ones say so.
  const pictured = nearby.filter(other => other.local && other.photo);
  const cards = pictured.length >= 3 ? pictured.slice(0, 3) : [];
  const others = nearby.filter(other => !cards.includes(other)).slice(0, cards.length ? 6 : 8);

  const photo = storePhoto(store, "large");
  const photoAlt = (other: ScoredStore) => x("photoAlt", { store: storeLabel(other), place: storeWhere(other) });
  // The line about what the photo shows is in English only.
  const heroAlt = locale === "en" && detail.photoWords ? `${photoAlt(store)}: ${detail.photoWords}` : photoAlt(store);
  // No photo: a street map with the stores around it.
  const map = <StreetMap here={store.id} label={pages("mapLabel", { count: nearby.length + 1, city: store.locality ?? "" })} fit={[store, ...nearby.slice(0, 4)].map(({ id }) => id)} className="absolute inset-0 rounded-none border-0"
    stores={[store, ...nearby].map(other => ({ id: other.id, at: other.location, name: storeLabel(other), place: other.street, href: storeHref(other, locale), score: other.score, hours: other.closure ? undefined : other.openingHours, zone: other.timezone }))} />;

  const rated = !gone && !!store.rating && !!store.reviewCount;
  const showRatings = rated && store.reviewCount! >= MIN_RATINGS;
  const oneDecimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1, numberingSystem: locale === "ar" ? "arab" : "latn" });
  const rating = rated ? oneDecimal.format(store.rating!) : "";
  const siteRating = (site: string, on: SiteRating) => <bdi dir="ltr">{site} {oneDecimal.format(on.rating)} ({count(on.count)})</bdi>;
  const ratingText = rated ? x("rating", { rating, count: store.reviewCount!, n: count(store.reviewCount!) }) : "";
  const topics = topTopics(detail), stars = starCounts(detail);
  const { access, plan } = gone ? { access: [], plan: [] } : visitFacts(detail);
  const about = !gone && !!(text || website || access.length || plan.length);

  const holidays = hasHours ? [...store.holidays ?? []].sort() : [];
  const dayName = (day: number) => new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));
  const checked = detail.sourceUpdatedAt && new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC", numberingSystem: locale === "ar" ? "arab" : "latn" }).format(new Date(detail.sourceUpdatedAt));
  // Chinese sentences follow each other without a space.
  const gap = locale.startsWith("zh") ? "" : " ";

  const cityPage = cityPageFor(store), independentCity = independentCityFor(store);
  const cityLink = independentCity ? { href: `/independent-thrift-stores/${independentCity.slug}`, name: directory("independentCityTitle", { place: independentCity.city }), text: directory("independentCityTitle", { place: independentCity.city }) }
    : cityPage && { href: `/${cityPage.base}/${cityPage.city.slug}`, name: `${cityPage.city.city}, ${cityPage.city.state}`, text: brand ? page("allNear", { brand: brand.name, city: cityPage.city.city }) : x("allNear", { city: cityPage.city.city }) };
  // The way up: its state, its town and its neighborhood, each a page that lists this store.
  const state = STATES.find(({ code }) => code === store.region), town = closed ? undefined : townOf(store), area = closed ? undefined : areaOfStore(store);
  const crumbs = [
    { name: pages("home"), href: "/" },
    ...(state ? [{ name: state.name, href: `/thrift-stores/state/${state.slug}` }] : []),
    ...(town && hasTownPage(town) ? [{ name: town.city, href: `/thrift-stores/${town.slug}` }] : []),
    ...(area ? [{ name: area.name, href: `/thrift-stores/${area.slug}` }] : []),
  ];
  const here = brand && store.street ? store.street : label;
  const url = SITE_URL + localizedPath(`/stores/${slug}`, locale);
  const image = photo ? { "@type": "ImageObject", contentUrl: SITE_URL + photo, url: SITE_URL + photo, caption: heroAlt, ...PHOTO_SIZE.large } : undefined;

  // A list of chain stores repeats a few names. The street tells them apart, so it leads. The town is named only where it is another one.
  const rowText = (other: ScoredStore) => {
    const name = storeLabel(other), lead = !storeBrandId(other) || !other.street ? name : other.street, rest = lead === name ? other.street : getBrand(storeBrandId(other)!)!.name;
    const town = other.locality === store.locality ? undefined : other.locality;
    return { name: lead, place: (rest || town) && <>{rest && <span className="text-foreground">{rest}</span>}{rest && town && ", "}{town}</> };
  };

  const nearbyStores = (nearby.length > 0 || cityLink) && (
    <div id="nearby" className="scroll-mt-20">
      {cards.length > 0 && (
        <Section title={x("localNearby")} className="mt-14 lg:mt-20">
          <ul className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-5 sm:mt-6 sm:grid-cols-3">
            {cards.map(other => (
              <li key={other.id} data-store-id={other.id} className="group relative flex items-center gap-4 sm:block">
                <StorePhoto src={storePhoto(other, "small")} alt={photoAlt(other)} className="max-sm:w-28 max-sm:shrink-0 max-sm:rounded-xl" />
                <div className="min-w-0 flex-1 text-[0.9375rem] sm:mt-3 sm:flex sm:items-start sm:justify-between sm:gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg leading-snug font-semibold"><a data-store-page href={storeHref(other, locale) ?? directionsUrl(other)} className="underline decoration-foreground/25 underline-offset-4 group-hover:decoration-current after:absolute after:inset-0 after:rounded-2xl active:after:bg-foreground/[0.06]"><bdi>{storeLabel(other)}</bdi></a></h3>
                    <p className="tabular mt-0.5">{t("away", { distance: formatDistance(other.distanceMiles, locale) })}</p>
                    <NearbyStatus hours={other.openingHours} timezone={other.timezone} holidays={other.holidays} className="font-medium" />
                  </div>
                  <ScoreTile score={other.score} className="max-sm:hidden" />
                </div>
                <ScoreTile score={other.score} className="sm:hidden" />
              </li>
            ))}
          </ul>
        </Section>
      )}
      {others.length > 0 && (
        <Section title={cards.length ? page("nearby") : x("nearby")} className="mt-14 lg:mt-16">
          <NearbyRows className="lg:grid-cols-2" rows={others.map(other => ({ id: other.id, ...rowText(other), miles: other.distanceMiles, local: !!other.local, score: other.score, href: storeHref(other, locale), directions: directionsUrl(other), hours: other.openingHours, timezone: other.timezone, holidays: other.holidays }))} />
        </Section>
      )}
      {cityLink && <p className={nearby.length ? "mt-4" : "mt-12"}><Link href={cityLink.href} className="inline-block py-2.5 font-medium underline decoration-foreground/25 underline-offset-4 hover:decoration-current">{cityLink.text}<ArrowRight className="ms-1.5 inline size-4 align-[-0.125em] rtl:rotate-180" aria-hidden /></Link></p>}
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "BreadcrumbList", itemListElement: [...crumbs, { name: here, href: `/stores/${slug}` }].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, name: crumb.name, item: SITE_URL + (crumb.href === "/" && locale === "en" ? "" : localizedPath(crumb.href, locale)) })) },
          { "@type": "WebPage", "@id": url, url, name: label, inLanguage: locale, isPartOf: { "@id": `${SITE_URL}#website` }, mainEntity: { "@id": `${SITE_URL}/stores/${storeSlug(store)}#store` }, dateModified: storeDate(store), ...(image ? { primaryImageOfPage: image } : {}) },
          storeSchema(store, store.locality ? `${label}, ${store.locality}` : label, { description: text?.summary, image, access: access.map(key => x(`access_${key}`)) }),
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

          <div className="mt-4 lg:mt-8">
            {/* On a phone a photo opens the page. A map we already know we need waits below the buttons. */}
            <StoreHero media={<StorePhoto src={photo} size="large" fallback={map} alt={heroAlt} priority className={cn("lg:order-2", gone && "data-[photo=shown]:opacity-60 data-[photo=shown]:grayscale", !photo && "max-lg:order-2")} />}>
              <StoreHeading name={label} place={brand ? street : undefined} gone={gone} />
              {!closed && <ListingStatus hours={store.openingHours} timezone={store.timezone} holidays={holidays} canAsk={!!(phone || website)} className="mt-4" />}
              <p className="mt-3 text-lg"><bdi dir="ltr">{address}</bdi>{store.neighborhood && <span className="block text-muted-foreground"><bdi>{store.neighborhood}</bdi></span>}</p>
              {local && !gone && <LocalMark className="mt-1 text-lg">{page("localShopLong")}</LocalMark>}
              {store.unlisted && <p className="mt-3 max-w-prose font-medium">{x("unlisted")}</p>}
              {showRatings ? (
                <a href="#ratings" className="group mt-5 flex w-fit items-center gap-4">
                  <ScoreTile score={store.score} size="lg" />
                  <span className="text-lg leading-snug"><span className="block font-semibold">{x("name")}</span><span className="tabular flex items-center gap-1.5 underline decoration-foreground/30 underline-offset-4 group-hover:decoration-current"><Star className="size-[1em] fill-current" aria-hidden />{ratingText}</span></span>
                </a>
              ) : rated && <p className="tabular mt-1 flex items-center gap-1.5 text-lg"><Star className="size-[1em] fill-current" aria-hidden />{ratingText}</p>}
              <StoreActions closed={closed} directions={directionsUrl(store)} phone={phone} hasNearby={nearby.length > 0} className="mt-6" />
            </StoreHero>
          </div>

          {closed && nearbyStores}

          {(hasHours || about) && <div className={cn("mt-12 grid gap-x-16 gap-y-12 lg:mt-20", hasHours && about && (text ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : "lg:grid-cols-2"), !(hasHours && about) && "max-w-prose")}>
            {hasHours && (
              <Section title={t("hours")} className={text ? "lg:order-2" : undefined}>
                <div className="mt-3"><HoursChart hours={store.openingHours} timezone={store.timezone} holidays={holidays} /></div>
                {holidays.length > 0 && <p className="mt-3 text-[0.9375rem] leading-snug">{x("holiday", { days: new Intl.ListFormat(locale).format(holidays.map(dayName)) })}</p>}
              </Section>
            )}
            {about && <Section title={x(text ? "expect" : "details")}>
              {text && <p className="mt-4 max-w-prose text-xl leading-relaxed text-pretty">{text.summary}</p>}
              {text && text.goodToKnow.length > 0 && <ul className="mt-6 max-w-prose list-disc space-y-2 ps-5 text-[1.0625rem] leading-snug marker:text-muted-foreground">{text.goodToKnow.map(item => <li key={item.tip}>{item.tip}</li>)}</ul>}
              <dl className={cn("flex max-w-prose flex-wrap gap-x-12 gap-y-4 text-[0.9375rem]", text ? "mt-8" : "mt-4")}>
                {access.length > 0 && <div><dt className="font-medium">{x("access")}</dt>{access.map(key => <dd key={key} className="mt-0.5">{x(`access_${key}`)}</dd>)}</div>}
                {plan.length > 0 && <div><dt className="font-medium">{x("plan")}</dt>{plan.map(key => <dd key={key} className="mt-0.5">{x(`plan_${key}`)}</dd>)}</div>}
                {website && <div className="min-w-0"><dt className="font-medium">{t("website")}</dt><dd><a data-store-website href={website} target="_blank" rel="noopener noreferrer" className="-mt-2 inline-flex min-h-11 max-w-full items-center gap-1.5 underline decoration-foreground/25 underline-offset-4 hover:decoration-current"><bdi dir="ltr" className="[overflow-wrap:anywhere]">{prettyDomain(website)}</bdi><ExternalLink className="size-3.5 shrink-0" aria-hidden /></a></dd></div>}
              </dl>
            </Section>}
          </div>}

          {showRatings && (
            <section id="ratings" className="mt-14 scroll-mt-20 lg:mt-20">
              <h2 className="text-2xl font-semibold tracking-tight">{x("reviews")}</h2>
              <div className="mt-5 grid gap-x-16 gap-y-10 lg:grid-cols-2">
                <div>
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><span className="tabular text-6xl leading-none font-semibold tracking-[-0.04em]">{rating}</span><span className="text-[1.0625rem]">{x("outOf", { count: store.reviewCount!, n: count(store.reviewCount!) })}</span></p>
                  {text?.reviews && <p className="mt-5 max-w-prose text-[1.0625rem] leading-relaxed text-pretty">{text.reviews}</p>}
                  {stars.length > 0 && <div className="mt-6 max-w-md"><StarBars stars={stars} label={x("stars")} locale={locale} name={star => x("star", { count: star, n: count(star) })} /></div>}
                </div>
                <div>
                  <h3 className="flex items-center gap-3 text-[1.0625rem] font-medium"><ScoreTile score={store.score} />{x("name")}</h3>
                  <ScoreParts score={store.score} className="mt-5" />
                  <Link href="/how-we-score" className="mt-2 inline-flex min-h-11 items-center text-[0.9375rem] underline decoration-foreground/25 underline-offset-4 hover:decoration-current">{x("how")}</Link>
                </div>
              </div>
              {topics.length > 0 && <div className="mt-12">
                <h3 className="text-xl font-semibold tracking-tight">{x("mention")}</h3>
                <TopicBars topics={topics} label={x("mention")} locale={locale} mentions={value => x("mentions", { count: value, n: count(value) })} />
              </div>}
              <p className="mt-4 flex flex-wrap items-center gap-x-4 text-[0.8125rem] text-muted-foreground">{x("counts")}{store.googlePlaceId && <a data-store-reviews href={googleReviewsUrl(store.googlePlaceId)} target="_blank" rel="noopener noreferrer" title={detail.ratedOn && x("readOn", { site: "Google" })} className="inline-flex min-h-11 items-center underline decoration-foreground/25 underline-offset-4 hover:text-foreground">{detail.ratedOn ? siteRating("Google", detail.ratedOn.google) : x("readOn", { site: "Google" })}</a>}{detail.ratedOn && <a data-store-reviews href={yelpUrl(store)} target="_blank" rel="noopener noreferrer" title={x("readOn", { site: "Yelp" })} className="inline-flex min-h-11 items-center underline decoration-foreground/25 underline-offset-4 hover:text-foreground">{siteRating("Yelp", detail.ratedOn.yelp)}</a>}</p>
            </section>
          )}

          {!closed && nearbyStores}

          <footer className="type-support mt-14 max-w-prose text-muted-foreground lg:mt-20">
            <p>
              {checked && <>{x("source", { date: checked })}{gap}</>}
              {text && <>{x("ai")}{gap}</>}
              {hasHours && store.hoursSource === "openstreetmap" && page.rich("sourceHoursMap", { link: chunks => <a className="underline underline-offset-2 hover:text-foreground" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">{chunks}</a> })}
            </p>
            <ReportListing storeId={store.id} storeName={store.name} label={page("report")} />
          </footer>
        </article>
      </main>
      <CityFooter />
    </div>
  );
}
