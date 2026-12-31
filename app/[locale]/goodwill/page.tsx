import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CityHeader, CityFooter } from "@/components/city/chrome";
import { hubStates, hubStores } from "@/components/directory/data";
import { AboutChain, HubHero, OtherChains, TopCities } from "@/components/directory/hub";
import { HubQuestions } from "@/components/directory/hub-questions";
import { CountedStates, LocalShops, Section } from "@/components/directory/parts";
import { JsonLd } from "@/components/json-ld";
import { getBrand } from "@/lib/brands";
import { STATES } from "@/lib/cities";
import { pageMetadata } from "@/lib/seo";

const SITE_URL = "https://www.thriftly.xyz";

export async function generateMetadata({params}: {params: Promise<{locale: string}>}): Promise<Metadata> {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations({locale, namespace: "pages"});
  return pageMetadata(t("hubMeta", {count: hubStores("goodwill").length}), t("hubDescription"), "/goodwill", true, locale);
}

export default async function GoodwillHub({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const d = await getTranslations("directory");
  const base = SITE_URL + (locale === "en" ? "" : `/${locale}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: t("home"), item: base },
          { "@type": "ListItem", position: 2, name: t("hubShort"), item: `${base}/goodwill` },
        ],
      },
      {
        "@type": "ItemList",
        name: t("hub"),
        itemListElement: STATES.map((s, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: t("stateTitle", {place: s.name}),
          item: `${base}/goodwill/state/${s.slug}`,
        })),
      },
    ],
  };
  const brand = getBrand("goodwill")!;
  const states = hubStates("goodwill", locale);
  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLd} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <div className="page-width page-body">
          <HubHero hub="goodwill" brand={brand} title={t("hub")} here={t("hubShort")} states={states} />
          <Section title={d("pickState")}><CountedStates states={states} /></Section>
          <TopCities hub="goodwill" />
          <AboutChain hub="goodwill" brand={brand} />
          <LocalShops brief />
          <OtherChains hub="goodwill" />
          <HubQuestions brand={brand} />
        </div>
      </main>
      <CityFooter />
    </div>
  );
}
