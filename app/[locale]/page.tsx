import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { HomeCities, type HomeCity } from "@/components/home-cities";
import { HomeCountry, type Side } from "@/components/home-country";
import { HomeKinds } from "@/components/home-kinds";
import { HomeLocal } from "@/components/home-local";
import { HomeScore } from "@/components/home-score";
import { HomeSearch } from "@/components/home-search";
import { Link } from "@/i18n/navigation";
import { BRANDS } from "@/lib/brands";
import { CITIES, getCity } from "@/lib/cities";
import { cityCentroid } from "@/lib/city-data";
import { nearestFirst } from "@/lib/distance";
import { formatCount } from "@/lib/format";
import { allBundledStores, locateBundledStores } from "@/lib/locate";
import { hasStorePage } from "@/lib/store-link";

/** Cities people know, spread over the country, and the side of the city its name has room on. */
const KNOWN_CITIES: [slug: string, side: Side][] = [
  ["new-york-ny", "right"], ["los-angeles-ca", "left"], ["chicago-il", "above"], ["houston-tx", "below"],
  ["phoenix-az", "right"], ["san-diego-ca", "left"], ["dallas-tx", "above"], ["austin-tx", "left"],
  ["seattle-wa", "left"], ["denver-co", "above"], ["atlanta-ga", "below"], ["miami-fl", "right"],
  ["minneapolis-mn", "above"], ["san-francisco-ca", "inland"],
];
/** The one city whose local shops we have reviewed so far. */
const LOCAL_CITY = "san-diego-ca";
const LOCAL_SHOWN = 4;

function nearCity(slug: string) {
  const city = getCity(slug), center = cityCentroid(slug);
  return city && center ? { city, center, stores: locateBundledStores(center, city.radiusMiles) } : null;
}

/** Only the site's own languages. A file name such as /robots2.txt also lands here and is a 404. */
export const dynamicParams = false;

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages");
  const d = await getTranslations("directory");
  const number = (n: number) => formatCount(n, locale);

  const stores = allBundledStores();
  const total = { n: stores.length, count: number(stores.length) };
  const cities = KNOWN_CITIES.flatMap(([slug, side]): HomeCity[] => {
    const near = nearCity(slug);
    return near?.stores.length ? [{ slug, side, name: near.city.city, state: near.city.state, stores: near.stores, location: near.center }] : [];
  }).sort((a, b) => b.stores.length - a.stores.length);
  const cityPages = CITIES.filter(({ slug }) => nearCity(slug)?.stores.length).length;
  const local = nearCity(LOCAL_CITY)!;
  // The ones that can say when they open go first.
  const independent = nearestFirst(local.stores.filter(store => store.operatorType === "independent"));
  const shops = [...independent.filter(hasStorePage), ...independent.filter(store => !hasStorePage(store))];

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <CityHeader search={false} />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <section className="page-width grid gap-x-18 gap-y-8 pt-8 sm:pt-12 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:items-center lg:pt-8">
          <div className="lg:relative lg:z-10">
            <h1 className="type-page">{t("landing.title")}</h1>
            <p className="mt-4 max-w-[46ch] text-[1.0625rem] leading-relaxed text-muted-foreground">
              {t("landing.lead", { ...total, states: number(new Set(stores.map(store => store.region)).size), hours: number(stores.filter(hasStorePage).length) })}
            </p>
            <HomeSearch className="mt-6 lg:mt-8" />
            <noscript><p className="mt-2">{t.rich("landing.noScript", { cities: chunks => <Link href="/thrift-stores" className="font-medium underline underline-offset-4">{chunks}</Link> })}</p></noscript>
          </div>
          {/* The country runs to the edge of the screen. The words keep the page's margin. Names over
              the Pacific stay inside the gap, or inside the screen where the Pacific is the edge. */}
          <HomeCountry stores={stores} cities={cities} label={t("landing.mapLabel", total)} className="sm:max-lg:ml-8 lg:me-[calc((min(100vw,var(--page-width))-100vw)/2)] lg:rtl:me-[calc((min(100vw,var(--page-width))-100vw)/2+1.5rem)]" />
        </section>

        <section className="page-width section-gap">
          <Heading title={t("landing.cities")}>{t("landing.citiesIntro", { radius: number(getCity(cities[0].slug)!.radiusMiles) })}</Heading>
          <div className="mt-6"><HomeCities cities={cities} /></div>
          <p className="mt-4 flex flex-wrap gap-x-8">
            <More href="/thrift-stores">{t("landing.allCities", { n: cityPages, count: number(cityPages) })}</More>
            <More href="/search">{d("openMap")}</More>
          </p>
        </section>

        {shops.length > 0 && (
          <section className="section-gap border-y border-border bg-card py-10 [--surface:var(--card)] sm:py-14">
            <div className="page-width">
              <HomeLocal shops={shops.slice(0, LOCAL_SHOWN)} around={local.stores} center={local.center} centerName={local.city.city}
                label={t("landing.localMap", { place: local.city.city, count: number(local.stores.length), local: number(shops.length) })}>
                <Heading title={t("landing.local")}>{t("landing.localBody")}</Heading>
                <p className="mt-3 max-w-[60ch]">{t("landing.localPilot", { n: shops.length, count: number(shops.length), place: local.city.city })}</p>
                <p className="mt-1"><More href={`/independent-thrift-stores/${LOCAL_CITY}`}>{t("landing.localAll")}</More></p>
              </HomeLocal>
            </div>
          </section>
        )}

        <section className="page-width section-gap">
          <Heading title={t("landing.kinds")}>{t("landing.kindsIntro")}</Heading>
          <div className="mt-8"><HomeKinds brands={BRANDS} stores={stores} /></div>
        </section>

        <section id="how-it-works" className="page-width section-gap mb-16 grid scroll-mt-20 gap-x-16 gap-y-8 sm:mb-20 max-lg:grid-cols-[minmax(0,1fr)] lg:grid-cols-[1fr_1.05fr]">
          <div>
            <Heading title={t("scoreHow")}>{t("landing.scoreBody")}</Heading>
            <p className="mt-3"><More href="/how-we-score">{t("methodLink")}</More></p>
          </div>
          <HomeScore />
        </section>
      </main>
      <CityFooter />
    </div>
  );
}

function Heading({ title, children }: { title: string; children?: React.ReactNode }) {
  return <><h2 className="type-section">{title}</h2>{children && <p className="mt-2 max-w-[60ch] text-muted-foreground">{children}</p>}</>;
}

function More({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-medium underline underline-offset-4">{children}<ArrowRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden /></Link>;
}
