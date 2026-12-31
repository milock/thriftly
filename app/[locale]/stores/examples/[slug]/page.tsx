import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink, Navigation, Phone, Star, Store } from "lucide-react";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { JsonLd } from "@/components/json-ld";
import { HoursChart } from "@/components/store-page/hours-chart";
import { LocalMark } from "@/components/store-page/local-mark";
import { ClosedNotice } from "@/components/store-page/closed-notice";
import { ListingStatus, NearbyStatus } from "@/components/store-page/listing-status";
import { sizedPhoto, usablePhoto } from "@/components/store-page/photo-link";
import { ReviewProfiles } from "@/components/store-page/review-profiles";
import { StoreMap } from "@/components/store-page/store-map";
import { StorePhoto } from "@/components/store-page/store-photo";
import data from "@/data/examples/enriched-stores.json";
import { holidayDays, photoStillWorks, type Enrichment, type ListedStore } from "@/lib/enriched-store";
import { directionsUrl, formatDistance, formatPhone, safeWebsiteUrl, telUrl } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { localFirst } from "@/lib/local-shops";
import { combinedRating, googleReviewsUrl, type ReviewProfile } from "@/lib/review-profiles";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { listedStoreSchema } from "@/lib/store-schema";
import { toStateAbbr } from "@/lib/us-states";
import { cn } from "@/lib/utils";

// EXAMPLE of a store page built from the new listings database. English only, kept out of
// search and sitemaps. It moves into stores/[slug] once the national data is in.
type Nearby = Pick<ListedStore, "cid" | "name" | "street" | "city" | "location" | "placeId" | "rating" | "reviewCount" | "openingHours" | "image" | "sourceUpdatedAt"> & { local: boolean; miles: number };
type Example = { store: ListedStore; local: boolean; timezone: string; text?: Enrichment; reviewProfiles?: ReviewProfile[]; nearby: Nearby[] };
const FULL = data as unknown as Record<string, Example>;
const BASE = FULL["ob-thrift-ocean-beach"];
/** The same shop with parts taken away, to see that the page closes up around what is missing. */
const EXAMPLES: Record<string, Example> = {
  ...FULL,
  "photo-expired": { ...BASE, store: { ...BASE.store, image: "https://lh3.googleusercontent.com/p/expired=w408-h408-k-no" }, nearby: BASE.nearby.map(other => ({ ...other, image: undefined })) },
  "name-and-street-only": { ...BASE, text: undefined, reviewProfiles: undefined, nearby: [], store: { cid: BASE.store.cid, name: BASE.store.name, street: BASE.store.street, city: BASE.store.city, region: BASE.store.region, zip: BASE.store.zip, location: BASE.store.location } as ListedStore },
};
type Params = { slug: string; locale: string };

export const dynamicParams = false;
export function generateStaticParams() { return Object.keys(EXAMPLES).map(slug => ({ slug })); }

const withoutNumber = (street?: string) => street?.replace(/^\d+\s/, "").replace(/,?\s+(?:(?:ste|suite|unit|apt|bldg)\b\.?|#).*$/i, "") ?? "";
const count = (value: number) => value.toLocaleString("en-US");
const plural = (value: number, word: string) => `${count(value)} ${word}${value === 1 ? "" : "s"}`;
const list = (items: string[]) => new Intl.ListFormat("en").format(items);
/** The listing often repeats the city after a dash. The address says it already. */
const shortName = ({ name, city }: Pick<ListedStore, "name" | "city">) => city && new RegExp(`\\s[-–]\\s${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`).test(name) ? name.slice(0, -city.length - 3) : name;
const fullAddress = (store: ListedStore) => [store.street, store.city, [toStateAbbr(store.region) ?? store.region, store.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
/** A shop that is not trading. Its page stays for people who look it up, but never in search results. */
const closure = (store: ListedStore) => store.status === "closed_forever" ? "for good" : store.status === "temporarily_closed" ? "for now" : null;
/** Says only what the page has, so a bare listing never promises hours or a phone number. */
function plainDescription({ store, nearby }: Example) {
  const closed = closure(store);
  if (closed) return `${[shortName(store), store.street, store.city].filter(Boolean).join(", ")} is ${closed === "for good" ? "permanently" : "temporarily"} closed.${nearby.length ? ` See ${plural(nearby.length, "other thrift store")} nearby.` : ""}`;
  const has = list([parseHours(store.openingHours) && "opening hours", store.phone && "phone number", "address", "directions", nearby.length > 0 && "other thrift stores nearby"].filter(Boolean) as string[]);
  return `${[shortName(store), store.street, store.city].filter(Boolean).join(", ")}: ${has}.`;
}
/** People search a shop's name and city. A chain has several shops in one city, so its street goes in too. */
function pageTitle({ store, local }: Example) {
  const closed = closure(store);
  const facts = closed ? `${closed === "for good" ? "permanently" : "temporarily"} closed` : [parseHours(store.openingHours) && "hours", store.phone && "phone"].filter(Boolean).join(" and ") || "address and directions";
  return `${[shortName(store), !local && withoutNumber(store.street), store.city].filter(Boolean).join(", ")}: ${facts}`;
}
/** The one city whose list of independent shops has its own page today. */
const cityList = (store: ListedStore) => store.city === "San Diego" && toStateAbbr(store.region) === "CA" ? { href: "/independent-thrift-stores/san-diego-ca", name: "Independent thrift stores in San Diego" } : null;

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale } = await params;
  const example = EXAMPLES[slug];
  if (!example) notFound();
  return pageMetadata(pageTitle(example), example.text?.searchDescription ?? plainDescription(example), `/stores/examples/${slug}`, false, locale);
}

const BUTTON = "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-[scale,background-color] duration-100 ease-out motion-safe:active:scale-[0.97]";

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={className}><h2 className="text-2xl font-semibold tracking-tight">{title}</h2>{children}</section>;
}

/** A quiet bar chart: the words carry the facts, the bar shows how they compare. */
function Bars({ rows, label }: { rows: { name: string; value: number; text: string }[]; label: string }) {
  const most = Math.max(...rows.map(row => row.value));
  return (
    <div className="@container mt-4"><table className="w-full border-collapse text-[0.9375rem]">
      <caption className="sr-only">{label}</caption>
      <tbody>
        {rows.map(row => (
          <tr key={row.name}>
            <th scope="row" className="w-px whitespace-nowrap py-1.5 pe-4 text-start font-normal">{row.name}</th>
            <td className="py-1.5 @max-[13rem]:hidden" aria-hidden><div className="h-2 rounded-full bg-foreground/[0.07]"><div className={cn("h-full rounded-full bg-foreground/60", row.value > 0 && "min-w-1")} style={{ width: `${(row.value / most) * 100}%` }} /></div></td>
            <td className="tabular w-px whitespace-nowrap py-1.5 ps-4 text-end">{row.text}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

export default async function ExampleStorePage({ params }: { params: Promise<Params> }) {
  const { slug, locale } = await params;
  const example = EXAMPLES[slug];
  if (!example) notFound();
  setRequestLocale(locale);
  const { store, local, timezone, text, nearby } = example;
  const t = await getTranslations({ locale, namespace: "ui" });
  const page = await getTranslations({ locale, namespace: "store" });
  const name = shortName(store);
  const street = withoutNumber(store.street);
  const website = safeWebsiteUrl(store.website);
  const place = { location: store.location, address: store.address, googlePlaceId: store.placeId };
  const holidays = holidayDays(store.sourceUpdatedAt, timezone, store.openingHours).sort();
  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const address = fullAddress(store);
  const photo = usablePhoto(store.image);
  // No photo: the shop among its neighbors, from our own coordinates. One neighbor is not a map.
  const map = nearby.length >= 2 ? <StoreMap location={store.location} street={street} nearby={nearby.map(other => ({ ...other, name: shortName(other) }))} /> : undefined;
  const closed = closure(store);
  const gone = closed === "for good";
  const hasHours = !closed && parseHours(store.openingHours) !== null;
  // Cards need pictures. With fewer than three, every shop goes in one list and local ones say so.
  const pictured = nearby.filter(other => other.local && usablePhoto(other.image));
  const locals = pictured.length >= 3 ? pictured.slice(0, 3) : [];
  const others = localFirst(nearby.filter(other => !locals.includes(other)), other => other.miles, other => other.local).slice(0, locals.length ? 6 : 8);
  const city = cityList(store);
  const topics = Object.entries(store.reviewTopics ?? {}).sort((a, b) => b[1] - a[1]).filter(([, value]) => value >= 3).slice(0, 6);
  const stars = ["5", "4", "3", "2", "1"].map(star => ({ star, value: store.ratingDistribution?.[star] ?? 0 }));
  const total = stars.reduce((sum, row) => sum + row.value, 0);
  const profiles: ReviewProfile[] = example.reviewProfiles ?? (store.placeId && store.rating && store.reviewCount ? [{ site: "Google", url: googleReviewsUrl(store.placeId), rating: store.rating, count: store.reviewCount, checkedAt: store.sourceUpdatedAt?.slice(0, 10) ?? "" }] : []);
  const overall = combinedRating(profiles);
  // A chart and a large number over one or two opinions would overstate what is known.
  const showRatings = !!overall && overall.count >= 5;
  const access = Object.values(store.attributes ?? {}).flat();
  const hasAccess = (part: string) => access.includes(`has_wheelchair_accessible_${part}`);
  const accessText = hasAccess("entrance") && hasAccess("parking") ? "Wheelchair accessible entrance and parking" : hasAccess("entrance") ? "Wheelchair accessible entrance" : hasAccess("parking") ? "Wheelchair accessible parking" : null;

  const about = !gone && !!(text || accessText || website);

  const nearbyShops = <div id="nearby" className="scroll-mt-20">
          {locals.length > 0 && (
            <Section title="Local shops nearby" className="mt-14 lg:mt-20">
              {/* If every photo has expired, the picture boxes go and three text cards stay. */}
              <ul className="group/list mt-5 grid gap-x-6 gap-y-5 sm:mt-6 sm:grid-cols-3">
                {locals.map(other => (
                  <li key={other.cid} className="group relative flex items-center gap-4 sm:block">
                    <StorePhoto src={other.image} alt="" street={withoutNumber(other.street)} widths={[320, 640]} sizes="(min-width: 640px) 20rem, 7rem" className="max-sm:w-28 max-sm:shrink-0 max-sm:rounded-xl group-[&:not(:has([data-photo=shown]))]/list:hidden" />
                    <div className="min-w-0 text-[0.9375rem]">
                      <h3 className="text-lg font-semibold leading-snug sm:mt-3 sm:group-[&:not(:has([data-photo=shown]))]/list:mt-0">
                        <a href={directionsUrl({ location: other.location, googlePlaceId: other.placeId })} target="_blank" rel="noopener noreferrer" className="underline decoration-transparent underline-offset-4 after:absolute after:inset-0 after:rounded-2xl group-hover:decoration-current focus-visible:outline-none! focus-visible:after:outline-2 focus-visible:after:outline-offset-3 focus-visible:after:outline-brand active:after:bg-foreground/[0.06]">{shortName(other)}<span className="sr-only">, {t("directions")}</span></a>
                      </h3>
                      <p className="tabular mt-0.5">{t("away", { distance: formatDistance(other.miles, locale) })}{!!other.rating && !!other.reviewCount && `, ${other.rating.toFixed(1)} from ${plural(other.reviewCount, "rating")}`}</p>
                      <NearbyStatus hours={other.openingHours} timezone={timezone} holidays={holidayDays(other.sourceUpdatedAt, timezone, other.openingHours)} className="font-medium" />
                      <p aria-hidden className="mt-1 flex items-center gap-1.5 font-medium"><Navigation className="size-4" />{t("directions")}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {others.length > 0 && (
            <Section title={locals.length > 0 ? "More thrift stores nearby" : "Thrift stores nearby"} className="mt-14">
              <ul className="mt-3 grid gap-x-14 sm:grid-cols-2">
                {others.map(other => (
                  <li key={other.cid}>
                    <a href={directionsUrl({ location: other.location, googlePlaceId: other.placeId })} target="_blank" rel="noopener noreferrer" className="-mx-3 flex h-full min-h-14 items-start justify-between gap-4 rounded-xl px-3 py-2.5 text-[0.9375rem] transition-colors duration-100 hover:bg-foreground/[0.06] active:bg-foreground/[0.1]">
                      <span className="min-w-0"><span className="block text-base font-medium leading-snug">{shortName(other)}</span><span className="flex flex-wrap gap-x-2.5 text-muted-foreground">{other.street}{other.local && <span className="inline-flex items-center gap-1 text-foreground"><Store className="size-[1em]" aria-hidden />Local shop</span>}</span></span>
                      <span className="tabular shrink-0 text-end"><span className="flex items-center justify-end gap-2">{t("away", { distance: formatDistance(other.miles, locale) })}<Navigation className="size-4" aria-hidden /></span><NearbyStatus hours={other.openingHours} timezone={timezone} holidays={holidayDays(other.sourceUpdatedAt, timezone, other.openingHours)} /><span className="sr-only">{t("directions")}</span></span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}
  </div>;

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={{ "@context": "https://schema.org", "@graph": [
        ...(city && local ? [{ "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: city.name, item: SITE_URL + city.href }, { "@type": "ListItem", position: 2, name }] }] : []),
        listedStoreSchema(store, { name, holidays, url: `${SITE_URL}/stores/examples/${slug}`, description: text?.summary ?? plainDescription(example), image: photo && photoStillWorks(store.sourceUpdatedAt) ? sizedPhoto(photo, 1200, 675) : undefined }),
      ] }} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        {closed && <ClosedNotice closure={gone ? "permanent" : "temporary"} title={page(gone ? "closedForGood" : "closedForNow")} note={page(gone ? nearby.length > 0 ? "closedForGoodNearby" : "closedForGoodNote" : store.phone ? "closedForNowCall" : "closedForNowNote")} />}
        <article className={cn("site-gutter mx-auto max-w-5xl pb-16 sm:pt-8", photo && !closed ? "pt-4" : "pt-8")}>
          <div className={cn("grid items-center gap-x-12 gap-y-7", (photo || map) && "lg:grid-cols-2")}>
            {/* On a phone a photo opens the page. A map we already know we need waits below the buttons. */}
            {(photo || map) && <StorePhoto src={photo} fallback={map} alt={`${name}${street ? ` on ${street}` : ""}`} street={street} widths={[480, 768, 1080, 1440]} sizes="(min-width: 1024px) 30rem, calc(100vw - 2rem)" priority className={cn("max-lg:aspect-[16/10] lg:order-2", gone && "data-[photo=shown]:opacity-60 data-[photo=shown]:grayscale", !photo && "max-lg:order-2")} />}
            <div className="min-w-0">
              <h1 className={cn(gone && "text-muted-foreground", "text-balance font-semibold tracking-[-0.03em] [overflow-wrap:anywhere]", name.length > 40 ? "text-[1.75rem] leading-[1.1] sm:text-4xl sm:leading-[1.1]" : "text-[2.25rem] leading-[1.05] sm:text-5xl sm:leading-[1.02]", name.length <= 34 && "lg:text-[3.5rem] lg:leading-none lg:tracking-[-0.04em]")}>{name}</h1>
              {!closed && <ListingStatus hours={store.openingHours} timezone={timezone} holidays={holidays} canAsk={!!(store.phone || website)} className="mt-4" />}
              {address && <p className="mt-3 text-lg">{address}</p>}
              {local && !gone && <LocalMark className="mt-1 text-lg">Local shop, not part of a chain</LocalMark>}
              {overall && !gone && (showRatings
                ? <p><a href="#ratings" className="inline-flex min-h-11 items-center gap-1.5 text-lg underline decoration-foreground/30 underline-offset-4 hover:decoration-current"><Star className="size-[1em] fill-current" aria-hidden />{overall.rating.toFixed(1)} ({plural(overall.count, "review")})</a></p>
                : <p className="mt-1 flex items-center gap-1.5 text-lg"><Star className="size-[1em] fill-current" aria-hidden />{overall.rating.toFixed(1)} ({plural(overall.count, "review")})</p>)}
              {closed ? <div className={cn("flex flex-wrap gap-2", showRatings && !gone ? "mt-4" : "mt-6")}>
                {nearby.length > 0 && <a href="#nearby" className={`${BUTTON} bg-foreground px-6 text-background hover:bg-foreground/90 active:bg-foreground/80 max-sm:flex-1`}>{page("seeOpenNearby")}</a>}
                {!gone && store.phone && <a href={telUrl(store.phone)} className={`${BUTTON} bg-foreground/[0.07] px-4 hover:bg-foreground/[0.11] active:bg-foreground/[0.15] sm:px-5 max-sm:flex-1`}><Phone className="size-4" aria-hidden /><span className="sr-only">{t("call")} </span>{formatPhone(store.phone)}</a>}
              </div> : <div className={cn("flex flex-wrap gap-2", showRatings ? "mt-4" : "mt-6")}>
                <a href={directionsUrl(place)} target="_blank" rel="noopener noreferrer" className={`${BUTTON} bg-foreground px-6 text-background hover:bg-foreground/90 active:bg-foreground/80 max-sm:flex-1`}><Navigation className="size-4" aria-hidden />{t("directions")}</a>
                {store.phone && <a href={telUrl(store.phone)} className={`${BUTTON} bg-foreground/[0.07] px-4 hover:bg-foreground/[0.11] active:bg-foreground/[0.15] sm:px-5 max-sm:flex-1`}><Phone className="size-4" aria-hidden /><span className="sr-only">{t("call")} </span>{formatPhone(store.phone)}</a>}
              </div>}
            </div>
          </div>

          {closed && nearbyShops}
          {(hasHours || about) && <div className={cn("mt-12 grid gap-x-16 gap-y-12 lg:mt-20", hasHours && about && (text ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : "lg:grid-cols-2"), !(hasHours && about) && "max-w-prose")}>
            {hasHours && (
              <Section title={t("hours")} className={text ? "lg:order-2" : undefined}>
                <div className="mt-3"><HoursChart hours={store.openingHours} timezone={timezone} holidays={holidays} /></div>
                {holidays.length > 0 && <p className="mt-3 text-[0.9375rem] leading-snug">{list(holidays.map(day => dayNames[day]))} may be holiday hours.{store.phone ? " Call to check the usual ones." : ""}</p>}
              </Section>
            )}
            {about && <Section title={text ? "What to expect" : "Details"}>
              {text && <p className="mt-4 max-w-prose text-pretty text-xl leading-relaxed">{text.summary}</p>}
              {text && text.goodToKnow.length > 0 && (
                <ul className="mt-6 max-w-prose list-disc space-y-2 ps-5 text-[1.0625rem] leading-snug marker:text-muted-foreground">{text.goodToKnow.map(item => <li key={item.tip}>{item.tip}</li>)}</ul>
              )}
              {(accessText || website) && <dl className={cn("flex max-w-prose flex-wrap gap-x-12 gap-y-4 text-[0.9375rem]", text ? "mt-8" : "mt-4")}>
                {accessText && <div><dt className="font-medium">Access</dt><dd className="mt-0.5">{accessText}</dd></div>}
                {website && <div className="min-w-0"><dt className="font-medium">{t("website")}</dt><dd><a href={website} target="_blank" rel="noopener noreferrer" className="-mt-2 inline-flex min-h-11 max-w-full items-center gap-1.5 underline underline-offset-4"><span className="[overflow-wrap:anywhere]">{new URL(website).hostname.replace(/^www\./, "")}</span><ExternalLink className="size-3.5 shrink-0" aria-hidden /></a></dd></div>}
              </dl>}
            </Section>}
          </div>}

          {profiles.length > 0 && !gone && (
            <section id="ratings" className="mt-14 scroll-mt-20 lg:mt-20">
              <h2 className="text-2xl font-semibold tracking-tight">Reviews</h2>
              {overall && showRatings && <p className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-2"><span className="tabular text-6xl font-semibold leading-none tracking-[-0.04em]">{overall.rating.toFixed(1)}</span><span className="text-[1.0625rem]">out of 5, from {plural(overall.count, "review")}</span></p>}
              {text?.reviews && <p className="mt-5 max-w-prose text-pretty text-[1.0625rem] leading-relaxed">{text.reviews}</p>}
              <div className="mt-2"><ReviewProfiles profiles={profiles} name={name} /></div>
              {(topics.length > 0 || total >= 5) && <div className={cn("mt-8 grid items-start gap-x-16 gap-y-10", topics.length > 0 && total >= 5 ? "lg:grid-cols-2" : "max-w-prose")}>
                {topics.length > 0 && <div>
                  <h3 className="text-[1.0625rem] font-medium">What shoppers mention</h3>
                  <Bars label="Number of Google reviews that mention each subject" rows={topics.map(([topic, value]) => ({ name: topic[0].toUpperCase() + topic.slice(1), value, text: count(value) }))} />
                </div>}
                {total >= 5 && <div>
                  <h3 className="text-[1.0625rem] font-medium">Stars given</h3>
                  <Bars label="Google ratings by number of stars" rows={stars.map(row => ({ name: plural(Number(row.star), "star"), value: row.value, text: count(row.value) }))} />
                </div>}
                <p className="text-[0.8125rem] text-muted-foreground lg:col-span-2 lg:-mt-4">Counts from Google reviews.</p>
              </div>}
            </section>
          )}

          {!closed && nearbyShops}
          {city && <p className={others.length + locals.length > 0 ? "mt-5" : "mt-12"}><a href={city.href} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">All independent thrift stores in {store.city}</a></p>}
          {store.sourceUpdatedAt && <p className="mt-10 max-w-prose text-[0.8125rem] leading-relaxed text-muted-foreground">This page uses the store’s Google listing, checked {new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${store.sourceUpdatedAt.slice(0, 10)}T00:00:00Z`))}.{text ? " AI wrote the descriptions from that listing." : ""}{overall && !gone && overall.sites.length > 1 ? ` The rating combines ${list(overall.sites)}, and every review counts the same.` : ""}</p>}
        </article>
      </main>
      <CityFooter />
    </div>
  );
}
