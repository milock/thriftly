import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { pageMetadata } from "@/lib/seo";
import { Link } from "@/i18n/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { getCity, STATES, CITIES, type City } from "@/lib/cities";
import { mostShowHours, nearbyCities } from "@/lib/city-pages";
import { cityCentroid } from "@/lib/city-data";
import { locateBundledStores, datasetGeneratedAt } from "@/lib/locate";
import type { ScoredStore } from "@/lib/types";
import { parseHours, summarizeWeek } from "@/lib/hours";
import { CityPage as CityLayout, LocalShops } from "@/components/city/city-page";
import { Coverage } from "@/components/city/coverage";
import { NearbyCities } from "@/components/city/nearby-cities";
import { Questions } from "@/components/city/questions";
import { cityOrder } from "@/components/city/rows";
import { storeSchema } from "@/lib/store-schema";
import { nearestFirst } from "@/lib/distance";

const SITE_URL = "https://www.thriftly.xyz";

export const revalidate = 86400;
export const dynamicParams = false;

// Pre-render every city. Each just filters the bundled national dataset by the
// bundled centroid — no Overpass/Census/geocoding at build or request time.
export function generateStaticParams() {
  return CITIES.map((c) => ({ slug: c.slug }));
}

interface CityResult {
  stores: ScoredStore[];
}

// Locate the city via its bundled centroid, then filter the national dataset.
// Keep page content and indexability deterministic. React cache dedupes calls.
const getCityResult = cache(async (c: City): Promise<CityResult> => {
  const coords = cityCentroid(c.slug);
  if (!coords) return { stores: [] };
  const stores = locateBundledStores(coords, c.radiusMiles, ["goodwill"]);
  return { stores };
});

function stateSlugFor(code: string): string | undefined {
  return STATES.find((s) => s.code === code)?.slug;
}

type Translator = Awaited<ReturnType<typeof getTranslations>>;
function buildFaqs(c: City, stores: ScoredStore[], locale: string, t: Translator, ui: Translator) {
  // Counts and rankings of nothing answer nobody. The page says what is missing at the top.
  if (!stores.length) return [];
  const top = stores.find(store => store.score.catchment.tractCount > 0 && Object.values(store.score.factors).some(factor => factor.value != null));
  // The first question people have, answered with the closest store that lists its hours.
  const known = nearestFirst(stores).find(store => parseHours(store.openingHours));
  const week = known && parseHours(known.openingHours);
  const hours = week ? [{
    q: t("faqHoursQ", {city: c.city}),
    a: t("faqHoursA", {
      city: c.city,
      place: [known.street, known.locality ?? c.city].filter(Boolean).join(", "),
      hours: summarizeWeek(week, locale, ui("weekdaysShort").split(" "), {closed: ui("closedDay"), allDay: ui("allDay")}),
    }),
  }] : [];
  return [
    ...hours,
    {q: t("faqCountQ", {city: c.city}), a: t("faqCountA", {city: c.city, count: stores.length, radius: c.radiusMiles})},
    {q: t("faqBestQ", {city: c.city}), a: top ? t("faqBestA", {place: [top.street, top.locality ?? c.city].filter(Boolean).join(", "), score: Math.round(top.score.total)}) : t("faqNoScore")},
    {q: t("faqScoreQ", {city: c.city}), a: t("faqScoreA")},
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
  const { slug, locale } = await params;
  const c = getCity(slug);
  setRequestLocale(locale);
  if (!c) notFound();
  const t = await getTranslations({locale, namespace: "pages"});
  const {stores} = await getCityResult(c);
  const hours = mostShowHours(stores);
  const title = stores.length
    ? t(hours ? "cityMetaHours" : "cityMeta", {count: stores.length, place: `${c.city}, ${c.state}`})
    : t("stateTitle", {place: `${c.city}, ${c.state}`});
  const description = stores.length
    ? t(hours ? "cityDescriptionHours" : "cityDescription", {count: stores.length, radius: c.radiusMiles, place: `${c.city}, ${c.stateName}`})
    : t("cityEmptyDescription", {place: `${c.city}, ${c.stateName}`});
  return pageMetadata(title, description, `/goodwill/${c.slug}`, stores.length > 0, locale);

}

export default async function CityPage({ params }: { params: Promise<{ slug: string; locale: string }> }) {
  const { slug, locale } = await params;
  const c = getCity(slug);
  setRequestLocale(locale);
  if (!c) notFound();
  const t = await getTranslations({locale, namespace: "pages"});

  const { stores } = await getCityResult(c);
  const count = stores.length;
  const faqs = buildFaqs(c, stores, locale, t, await getTranslations({locale, namespace: "ui"}));
  const stateSlug = stateSlugFor(c.state);

  const directory = await getTranslations({locale, namespace: "directory"});
  const related = nearbyCities(c, ["goodwill"]);

  const base = SITE_URL + (locale === "en" ? "" : `/${locale}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t("home"), item: base },
          { "@type": "ListItem", position: 2, name: t("hubShort"), item: `${base}/goodwill` },
          ...(stateSlug
            ? [{ "@type": "ListItem", position: 3, name: c.stateName, item: `${base}/goodwill/state/${stateSlug}` }]
            : []),
          { "@type": "ListItem", position: stateSlug ? 4 : 3, name: `${c.city}, ${c.state}`, item: `${base}/goodwill/${c.slug}` },
        ],
      },
      ...(count
        ? [
            {
              "@type": "ItemList",
              name: t("cityList", {place: `${c.city}, ${c.state}`}),
              numberOfItems: count,
              itemListOrder: "https://schema.org/ItemListOrderAscending",
              itemListElement: cityOrder(stores).slice(0, 20).map((s, i) => ({
                "@type": "ListItem",
                position: i + 1,
                item: storeSchema(s, s.locality ? `${s.name}, ${s.locality}` : s.name),
              })),
            },
          ]
        : []),
      ...(faqs.length ? [{
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }] : []),
    ],
  };

  const generated = datasetGeneratedAt(["goodwill"]);
  const linkRow = "type-support inline-flex min-h-11 items-center gap-1.5 font-medium underline decoration-border underline-offset-4 hover:decoration-current";

  return (
    <CityLayout
      jsonLd={jsonLd}
      crumbs={[
        { name: t("home"), href: "/" },
        { name: t("states"), href: "/goodwill" },
        ...(stateSlug ? [{ name: c.stateName, href: `/goodwill/state/${stateSlug}` }] : []),
        { name: `${c.city}, ${c.state}` },
      ]}
      title={t("stateTitle", {place: `${c.city}, ${c.state}`})}
      intro={count ? directory("cityBrandIntro", {count, brand: "Goodwill", radius: c.radiusMiles, city: c.city}) : t("cityEmpty", {city: c.city})}
      city={c} stores={stores} base="goodwill" brandIds={["goodwill"]} brand="Goodwill"
      listHeading={t("mapped", {city: c.city})}
      afterList={c.slug === "los-angeles-ca" && (
        <p className="type-support mt-4 text-muted-foreground">{t("outletQuestion")} <Link className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-current" href="/goodwill/los-angeles-ca/outlets">{t("outletLink")}</Link></p>
      )}
    >
      <LocalShops city={c} />
      <NearbyCities city={c} cities={related} base="goodwill" brandIds={["goodwill"]}>
        {stateSlug && <Link href={`/goodwill/state/${stateSlug}`} className={linkRow}>{t("allCities", {place: c.stateName})}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>}
      </NearbyCities>
      <Questions
        title={faqs.length ? t("faqTitle", {city: c.city}) : undefined}
        items={[
          ...faqs.map(({q, a}) => ({q, a: <p>{a}</p>})),
          {q: directory("coverageLabel"), a: <Coverage city={c} generated={generated} independent={t("independent")} />},
        ]}
      />
    </CityLayout>
  );
}
