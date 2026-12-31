import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExternalLink, Navigation, Phone, Star } from "lucide-react";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { JsonLd } from "@/components/json-ld";
import { HoursChart } from "@/components/store-page/hours-chart";
import { LocalMark } from "@/components/store-page/local-mark";
import { StorePhoto } from "@/components/store-page/store-photo";
import { OpenStatus } from "@/components/store-page/open-status";
import data from "@/data/examples/enriched-stores.json";
import { holidayDays, type Enrichment, type ListedStore } from "@/lib/enriched-store";
import { directionsUrl, formatDistance, formatPhone, formatSourceDate, safeWebsiteUrl, telUrl } from "@/lib/format";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { listedStoreSchema } from "@/lib/store-schema";

// EXAMPLE of a store page built from the new listings database. English only, kept out of
// search and sitemaps. It moves into stores/[slug] once the national data is in.
type Nearby = Pick<ListedStore, "cid" | "name" | "street" | "city" | "location" | "placeId" | "rating" | "reviewCount" | "openingHours" | "image"> & { local: boolean; miles: number };
type Example = { store: ListedStore; local: boolean; timezone: string; text?: Enrichment; nearby: Nearby[] };
const FULL = data as unknown as Record<string, Example>;
const BASE = FULL["ob-thrift-ocean-beach"];
/** The same shop with parts taken away, to see that the page closes up around what is missing. */
const EXAMPLES: Record<string, Example> = {
  ...FULL,
  "photo-expired": { ...BASE, store: { ...BASE.store, image: "https://lh3.googleusercontent.com/p/expired=w408-h408-k-no" }, nearby: BASE.nearby.map(other => ({ ...other, image: undefined })) },
  "name-and-street-only": { ...BASE, text: undefined, nearby: [], store: { cid: BASE.store.cid, name: BASE.store.name, street: BASE.store.street, city: BASE.store.city, region: BASE.store.region, zip: BASE.store.zip, location: BASE.store.location } as ListedStore },
};
type Params = { slug: string; locale: string };

export const dynamicParams = false;
export function generateStaticParams() { return Object.keys(EXAMPLES).map(slug => ({ slug })); }

/** Google's photo links take the size at the end of the address. */
const sized = (url: string, width: number, height: number) => url.replace(/=[^=/]*$/, `=w${width}-h${height}-k-no`);
const withoutNumber = (street?: string) => street?.replace(/^\d+\s/, "") ?? "";
const count = (value: number) => value.toLocaleString("en-US");
const plainDescription = (store: ListedStore) => `${shortName(store)} is a ${(store.category ?? "secondhand store").toLowerCase()} at ${store.street} in ${store.city}. See the address, directions and other thrift stores nearby.`;
/** The listing often repeats the city after a dash. The address says it already. */
const shortName = (store: ListedStore) => store.name.replace(new RegExp(`\\s[-–]\\s${store.city}$`), "");

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug, locale } = await params;
  const example = EXAMPLES[slug];
  if (!example) notFound();
  return pageMetadata(`${shortName(example.store)}, ${example.store.street}: hours and phone`, example.text?.searchDescription ?? plainDescription(example.store), `/stores/examples/${slug}`, false, locale);
}

const BUTTON = "inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-transform duration-100 ease-out active:scale-[0.97] motion-reduce:transform-none";

function Section({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={className}><h2 className="text-2xl font-semibold tracking-tight">{title}</h2>{children}</section>;
}

/** A quiet bar chart: the words carry the facts, the bar shows how they compare. */
function Bars({ rows, label }: { rows: { name: string; value: number; text: string }[]; label: string }) {
  const most = Math.max(...rows.map(row => row.value));
  return (
    <table className="mt-4 w-full border-collapse text-[15px]">
      <caption className="sr-only">{label}</caption>
      <tbody>
        {rows.map(row => (
          <tr key={row.name}>
            <th scope="row" className="w-px whitespace-nowrap py-1.5 pe-4 text-start font-normal">{row.name}</th>
            <td className="py-1.5" aria-hidden><div className="h-2 rounded-full bg-foreground/[0.07]"><div className="h-full min-w-1 rounded-full bg-foreground/60" style={{ width: `${(row.value / most) * 100}%` }} /></div></td>
            <td className="tabular w-px whitespace-nowrap py-1.5 ps-4 text-end">{row.text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function ExampleStorePage({ params }: { params: Promise<Params> }) {
  const { slug, locale } = await params;
  const example = EXAMPLES[slug];
  if (!example) notFound();
  setRequestLocale(locale);
  const { store, local, timezone, text, nearby } = example;
  const t = await getTranslations({ locale, namespace: "ui" });
  const name = shortName(store);
  const website = safeWebsiteUrl(store.website);
  const place = { location: store.location, address: store.address, googlePlaceId: store.placeId };
  const holidays = holidayDays(store.sourceUpdatedAt, timezone, store.openingHours).sort();
  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const locals = nearby.filter(other => other.local).slice(0, 3);
  const others = nearby.filter(other => !locals.includes(other)).slice(0, 6);
  const street = withoutNumber(store.street);
  const topics = Object.entries(store.reviewTopics ?? {}).sort((a, b) => b[1] - a[1]).filter(([, value]) => value >= 3).slice(0, 6);
  const stars = ["5", "4", "3", "2", "1"].map(star => ({ star, value: store.ratingDistribution?.[star] ?? 0 }));
  const total = stars.reduce((sum, row) => sum + row.value, 0);
  const access = Object.values(store.attributes ?? {}).flat();
  const hasAccess = (part: string) => access.includes(`has_wheelchair_accessible_${part}`);
  const accessText = hasAccess("entrance") && hasAccess("parking") ? "Wheelchair accessible entrance and parking" : hasAccess("entrance") ? "Wheelchair accessible entrance" : hasAccess("parking") ? "Wheelchair accessible parking" : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={{ "@context": "https://schema.org", ...listedStoreSchema(store, { name, holidays, url: `${SITE_URL}/stores/examples/${slug}`, description: text?.summary ?? plainDescription(store), image: store.image ? sized(store.image, 1200, 675) : undefined }) }} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <article className="site-gutter mx-auto max-w-5xl pb-16 pt-4 sm:pt-8">
          <div className="grid items-center gap-x-12 gap-y-7 lg:grid-cols-2">
            <StorePhoto src={store.image} alt={`${name} on ${street}`} street={street} widths={[480, 960, 1440]} sizes="(min-width: 1024px) 30rem, 100vw" priority className="max-lg:aspect-[16/10] lg:order-2" />
            <div>
              <h1 className="text-balance text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-5xl sm:leading-[1.02]">{name}</h1>
              {local && <LocalMark className="mt-4 text-lg">Local shop, not part of a chain</LocalMark>}
              <p className={local ? "mt-1 text-lg" : "mt-4 text-lg"}>{store.street}, {store.city}, CA {store.zip}</p>
              <div className="mt-4"><OpenStatus hours={store.openingHours} timezone={timezone} /></div>
              {store.rating && store.reviewCount && (
                <p className="mt-1"><a href="#ratings" className="inline-flex min-h-8 items-center gap-1.5 text-lg underline decoration-transparent underline-offset-4 hover:decoration-current"><Star className="size-[1em] fill-current" aria-hidden />{store.rating.toFixed(1)} from {count(store.reviewCount)} Google ratings</a></p>
              )}
              <div className="mt-6 flex flex-wrap gap-2">
                <a href={directionsUrl(place)} target="_blank" rel="noopener noreferrer" className={`${BUTTON} bg-foreground px-6 text-background hover:bg-foreground/90 max-sm:flex-1`}><Navigation className="size-4" aria-hidden />{t("directions")}</a>
                {store.phone && <a href={telUrl(store.phone)} className={`${BUTTON} bg-muted px-4 sm:px-5 hover:bg-accent max-sm:flex-1`}><Phone className="size-4" aria-hidden /><span className="sr-only">{t("call")} </span>{formatPhone(store.phone)}</a>}
              </div>
            </div>
          </div>

          {(text || accessText || website || store.openingHours) && <div className="mt-14 grid gap-x-16 gap-y-12 lg:mt-20 lg:grid-cols-[minmax(0,1fr)_24rem]">
            {(text || accessText || website) && <section>
              <h2 className="text-2xl font-semibold tracking-tight">{text ? "What to expect" : "Details"}</h2>
              {text && <p className="mt-4 max-w-prose text-pretty text-xl leading-relaxed">{text.summary}</p>}
              {text && text.goodToKnow.length > 0 && (
                <ul className="mt-6 max-w-prose list-disc space-y-2 ps-5 text-[17px] leading-snug marker:text-muted-foreground">{text.goodToKnow.map(item => <li key={item.tip}>{item.tip}</li>)}</ul>
              )}
              <dl className="mt-8 grid max-w-prose gap-x-10 gap-y-5 text-[15px] sm:grid-cols-2">
                {text && text.bestFor.length > 0 && <div><dt className="font-medium">Good for</dt>{text.bestFor.map(item => <dd key={item.label} className="mt-1">{item.label}</dd>)}</div>}
                {(accessText || website) && <div className="space-y-5">
                  {accessText && <div><dt className="font-medium">Access</dt><dd className="mt-1">{accessText}</dd></div>}
                  {website && <div><dt className="font-medium">{t("website")}</dt><dd><a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1.5 underline underline-offset-4">{new URL(website).hostname.replace(/^www\./, "")}<ExternalLink className="size-3.5" aria-hidden /></a></dd></div>}
                </div>}
              </dl>
            </section>}
            {store.openingHours && (
              <Section title={t("hours")}>
                <div className="mt-3"><HoursChart hours={store.openingHours} timezone={timezone} /></div>
                {holidays.length > 0 && <p className="mt-3 text-[15px] leading-snug">{holidays.map(day => dayNames[day]).join(" and ")} hours are for a holiday week. Call to check the usual ones.</p>}
              </Section>
            )}
          </div>}

          {total > 0 && store.rating && (
            <section id="ratings" className="mt-14 scroll-mt-20 rounded-2xl bg-muted/60 p-5 sm:p-8 lg:mt-20">
              <h2 className="text-2xl font-semibold tracking-tight">What shoppers say</h2>
              <div className="mt-6 grid gap-x-16 gap-y-10 lg:grid-cols-2">
                <div>
                  <p className="flex items-baseline gap-3"><span className="tabular text-6xl font-semibold leading-none tracking-[-0.04em]">{store.rating.toFixed(1)}</span><span className="text-[17px]">out of 5, from {count(total)} Google ratings</span></p>
                  <Bars label="Google ratings by number of stars" rows={stars.map(row => ({ name: `${row.star} star${row.star === "1" ? "" : "s"}`, value: row.value, text: count(row.value) }))} />
                </div>
                {topics.length > 0 && (
                  <div>
                    <h3 className="text-[17px] font-medium">Mentioned most in reviews</h3>
                    <Bars label="How many Google reviews mention each subject" rows={topics.map(([topic, value]) => ({ name: topic[0].toUpperCase() + topic.slice(1), value, text: `${count(value)} reviews` }))} />
                  </div>
                )}
              </div>
            </section>
          )}

          {locals.length > 0 && (
            <Section title="Local shops nearby" className="mt-14 lg:mt-20">
              <ul className="mt-6 grid gap-x-6 gap-y-8 sm:grid-cols-3">
                {locals.map(other => (
                  <li key={other.cid}>
                    <a href={directionsUrl({ location: other.location, googlePlaceId: other.placeId })} target="_blank" rel="noopener noreferrer" className="group block rounded-2xl transition-transform duration-150 ease-out active:scale-[0.98] motion-reduce:transform-none">
                      <StorePhoto src={other.image} alt="" street={withoutNumber(other.street)} widths={[320, 640]} sizes="(min-width: 640px) 19rem, 100vw" className="max-sm:aspect-[16/9]" />
                      <h3 className="mt-3 text-lg font-semibold leading-snug underline decoration-transparent underline-offset-4 group-hover:decoration-current">{other.name}</h3>
                      <LocalMark className="mt-1 text-[15px]">Local shop</LocalMark>
                      <p className="tabular text-[15px]">{t("away", { distance: formatDistance(other.miles, locale) })}{other.rating ? `, ${other.rating.toFixed(1)} stars` : ""}</p>
                      <span className="sr-only">{t("directions")}</span>
                    </a>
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
                    <a href={directionsUrl({ location: other.location, googlePlaceId: other.placeId })} target="_blank" rel="noopener noreferrer" className="group -mx-3 flex min-h-14 items-center justify-between gap-4 rounded-xl px-3 py-2.5 hover:bg-muted">
                      <span className="min-w-0"><span className="block font-medium leading-snug">{other.name}</span><span className="block text-[15px] text-muted-foreground">{other.street}</span></span>
                      <span className="tabular flex shrink-0 items-center gap-3 text-[15px]">{t("away", { distance: formatDistance(other.miles, locale) })}<Navigation className="size-4" aria-hidden /><span className="sr-only">{t("directions")}</span></span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {store.sourceUpdatedAt && <p className="mt-14 max-w-prose text-[13px] leading-relaxed text-muted-foreground">{store.image ? "Photo, hours and ratings" : "Hours and ratings"} are from Google, checked {formatSourceDate(store.sourceUpdatedAt.slice(0, 10), locale)}.{text ? " AI wrote \u201cWhat to expect\u201d from the owner\u2019s description and review topics." : ""}</p>}
        </article>
      </main>
      <CityFooter />
    </div>
  );
}
