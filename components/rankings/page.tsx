import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createTranslator } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CityFooter, CityHeader } from "@/components/city/chrome";
import { CountLinks, Crumbs, Section } from "@/components/directory/parts";
import { JsonLd } from "@/components/json-ld";
import { LocalMark } from "@/components/store-page/local-mark";
import { StorePhoto } from "@/components/store-page/store-photo";
import { ScoreTile } from "@/components/thrift-score";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { localizedPath } from "@/i18n/routing";
import { BRANDS } from "@/lib/brands";
import { getState, STATES } from "@/lib/cities";
import { formatCount } from "@/lib/format";
import { LEAST_RATINGS, parseRanking, RANKED_BY, RANKING_MOST, RANKING_PAGE, rankingPath, SHOP_TYPES, type SearchParams } from "@/lib/ranking-query";
import { rankedAreas, rankedOn, rankedTowns, rankStores, usualRanking } from "@/lib/rankings";
import { shownScore } from "@/lib/score-view";
import { pageMetadata, SITE_URL } from "@/lib/seo";
import { storeHref, storeLabel } from "@/lib/store-link";
import { storeWhere } from "@/lib/store-name";
import { storePhoto } from "@/lib/store-photo";
import { cn } from "@/lib/utils";
import { RankingFilters, type RankingField } from "./filters";

/** These messages stay on the server. The shared ones are sent to the browser with every page. */
async function words(locale: string) {
  const messages: typeof import("@/messages/rankings/en.json") = (await import(`@/messages/rankings/${locale}.json`)).default;
  return createTranslator({ locale, messages });
}
type Translate = Awaited<ReturnType<typeof words>>;
const placeOf = (t: Translate, state?: string) => state ? getState(state)?.name ?? "" : t("country");

/** Every filter of a list shares its address in search engines: the plain list of that state. */
export async function rankingsMetadata(locale: string, state?: string): Promise<Metadata> {
  setRequestLocale(locale);
  if (state && !getState(state)) notFound();
  const t = await words(locale), best = usualRanking(state);
  const names = new Intl.ListFormat(locale).format(best.slice(0, 3).map(storeLabel));
  return pageMetadata(t("metaTitle", { place: placeOf(t, state) }), best.length ? t("metaDescription", { names }) : t("none"), `/rankings${state ? `/${state}` : ""}`, best.length > 0, locale);
}

export async function RankingsPage({ locale, state: slug, params }: { locale: string; state?: string; params: SearchParams }) {
  setRequestLocale(locale);
  const state = slug ? getState(slug) : undefined;
  if (slug && !state) notFound();
  const [t, ui, pages, thrift] = await Promise.all([words(locale), getTranslations("ui"), getTranslations("pages"), getTranslations("thrift")]);
  const n = (value: number) => formatCount(value, locale);

  const digits = new Intl.NumberFormat(locale, { numberingSystem: locale === "ar" ? "arab" : "latn", minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const stars = (value: number) => digits.format(value);

  // A town or neighborhood that is not offered is not a filter.
  const asked = parseRanking(params, slug), towns = state ? rankedTowns(state.code) : [];
  const town = towns.find(item => item.slug === asked.city), areas = town ? rankedAreas(town.slug) : [];
  const area = areas.find(item => item.slug === `${town!.slug}/${asked.area}`);
  const query = { ...asked, city: town?.slug, area: area ? asked.area : undefined };
  const ranked = rankStores(query), shown = ranked.slice(0, query.show);
  const place = area?.place ?? (town && state ? `${town.city}, ${state.code}` : placeOf(t, slug));

  const any = (name: string): [string, string] => ["", name];
  const fields: RankingField[] = [
    { key: "state", label: t("state"), choices: [any(t("anyState")), ...STATES.map(({ slug, name }): [string, string] => [slug, name]).sort((a, b) => a[1].localeCompare(b[1], "en"))] },
    ...(towns.length ? [{ key: "city" as const, label: t("city"), choices: [any(t("anyCity")), ...towns.map(({ slug, city }): [string, string] => [slug, city])] }] : []),
    ...(areas.length ? [{ key: "area" as const, label: t("area"), choices: [any(t("anyArea")), ...areas.map(({ slug, name }): [string, string] => [slug.split("/")[1], name]).sort((a, b) => a[1].localeCompare(b[1], "en"))] }] : []),
    { key: "shop", label: t("shop"), choices: [any(t("anyShop")), ["local", ui("localShops")], ...BRANDS.map(({ id, name }): [string, string] => [id, name])] },
    { key: "type", label: t("type"), choices: [any(t("anyType")), ...SHOP_TYPES.map((key): [string, string] => [key, t(`type_${key}`)])] },
    { key: "by", label: t("by"), choices: RANKED_BY.map(key => [key, key === "score" ? thrift("name") : thrift(`part_${key}`)]) },
    { key: "ratings", label: t("ratings"), choices: LEAST_RATINGS.map(value => [String(value), t("ratingsFrom", { n: n(value) })]) },
  ];

  const crumbs = [{ name: pages("home"), href: "/" }, { name: t("name"), href: "/rankings" }, ...(state ? [{ name: state.name, href: `/rankings/${state.slug}` }] : [])];
  const url = (path: string) => SITE_URL + localizedPath(path, locale);
  const title = t(query.lowest ? "lowestIn" : "bestIn", { place });
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "BreadcrumbList", itemListElement: crumbs.map(({ name, href }, i) => ({ "@type": "ListItem", position: i + 1, name, item: url(href) })) },
      { "@type": "ItemList", name: title, numberOfItems: shown.length, itemListElement: shown.map((store, i) => { const href = storeHref(store, locale); return { "@type": "ListItem", position: i + 1, name: storeLabel(store), ...(href ? { url: SITE_URL + href } : {}) }; }) },
    ],
  };
  const perState = Map.groupBy(slug ? [] : rankStores(parseRanking({})), store => store.region);
  const counts = slug ? [] : STATES.map(({ code, slug, name }) => ({ href: `/rankings/${slug}`, name, count: perState.get(code)?.length ?? 0 })).filter(({ count }) => count).sort((a, b) => a.name.localeCompare(b.name, "en"));

  return (
    <div className="flex min-h-dvh flex-col">
      <JsonLd data={jsonLd} />
      <CityHeader />
      <main id="main-content" tabIndex={-1} className="page-width page-body flex-1">
        <Crumbs steps={crumbs.slice(0, -1).map(({ name, href }) => [href, name])} here={crumbs.at(-1)!.name} />
        <h1 className="type-page mt-4 wrap-break-word">{title}</h1>
        <p className="type-body mt-3 max-w-[60ch] text-muted-foreground">{query.by === "score" ? t("lead") : t("leadPart", { part: thrift(`part_${query.by}`) })} <Link href="/how-we-score" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-current">{ui("howScoreStores")}</Link></p>
        <RankingFilters key={`${query.state}`} query={query} fields={fields} words={{ highest: t("highest"), lowest: t("lowest"), order: t("order"), more: t("more") }}>
          <p role="status" className="type-support text-muted-foreground">{t("count", { count: ranked.length, n: n(ranked.length) })}</p>
          {shown.length === 0 && <div className="mt-6"><p className="type-body">{t("none")}</p><Link href={rankingPath({ ...parseRanking({}, slug), lowest: query.lowest })} scroll={false} className={cn(buttonVariants({ variant: "outline" }), "mt-4")}>{t("clear")}</Link></div>}
          {shown.length > 0 && <ol className="@container mt-2 border-t border-border">
            {shown.map((store, i) => {
              const name = storeLabel(store), href = storeHref(store, locale), where = storeWhere(store), photo = storePhoto(store, "small");
              const points = rankedOn(store, query.by)!;
              return (
                <li key={store.id} data-ranked={store.id} className="group relative flex items-center gap-3 border-b border-border py-3.5 has-[h2_a:active]:bg-track sm:gap-4">
                  <span className="tabular type-support w-7 shrink-0 text-end text-muted-foreground sm:w-9">{n(i + 1)}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="type-row break-words">{href ? <a href={href} className="underline-offset-4 group-hover:underline after:absolute after:inset-0"><bdi>{name}</bdi></a> : <bdi>{name}</bdi>}</h2>
                    <p className="type-support text-muted-foreground"><bdi>{where}</bdi></p>
                    <div className="type-support mt-0.5 flex flex-wrap items-center gap-x-3">
                      {store.local && <LocalMark>{ui("localShop")}</LocalMark>}
                      {store.rating && <span className="tabular">★ {stars(store.rating)} ({n(store.reviewCount!)})</span>}
                      {query.by !== "score" && <span className="text-muted-foreground">{thrift("name")} {n(shownScore(store.score)!)}</span>}
                    </div>
                  </div>
                  {photo && <StorePhoto src={photo} alt={thrift("photoAlt", { store: name, place: where })} className="w-16 shrink-0 rounded-xl @max-[20rem]:hidden @lg:w-24" />}
                  {/* The tile has the number this list goes by. */}
                  {query.by === "score" ? <ScoreTile score={store.score} /> : <ScoreTile score={{ ...store.score, total: points }} label={`${thrift(`part_${query.by}`)}: ${n(Math.round(points))}`} />}
                </li>
              );
            })}
          </ol>}
          {ranked.length > shown.length && query.show < RANKING_MOST && <Link href={rankingPath({ ...query, show: Math.min(RANKING_MOST, query.show + RANKING_PAGE) })} scroll={false} prefetch={false} rel="nofollow" className={cn(buttonVariants({ variant: "outline" }), "mt-5 max-sm:w-full")}>{t("showMore")}</Link>}
        </RankingFilters>
        {state ? <p className="section-gap"><Link href={`/thrift-stores/state/${state.slug}`} className="inline-flex min-h-11 items-center underline decoration-border underline-offset-4 hover:decoration-current">{t("allIn", { place: state.name })}</Link></p>
          : <Section title={t("byState")}><CountLinks className="border-t border-border sm:border-0" links={counts} /></Section>}
      </main>
      <CityFooter />
    </div>
  );
}
