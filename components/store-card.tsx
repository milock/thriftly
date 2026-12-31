"use client";

import { useId, useState, type MouseEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Globe, Navigation, Phone } from "lucide-react";
import { DayBar } from "@/components/day-bar";
import { ListingEvidence, ListingSource } from "@/components/listing-details";
import { ReportListing } from "@/components/report-listing";
import { ScoreBreakdown } from "@/components/score-breakdown";
import { ScoreFigure } from "@/components/score-details";
import { HoursChart } from "@/components/store-page/hours-chart";
import { LocalMark } from "@/components/store-page/local-mark";
import { StorePhoto } from "@/components/store-page/store-photo";
import { StoreTitle } from "@/components/store-title";
import { buttonVariants } from "@/components/ui/button";
import type { ListedStore } from "@/lib/enriched-store";
import { directionsUrl, formatCount, formatDistance, formatPhone, prettyDomain, safeWebsiteUrl, telUrl } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { evidenceForStore } from "@/lib/store-evidence";
import { storeLabel } from "@/lib/store-link";
import type { StorePlace } from "@/lib/store-names";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The photo and rating come with the listings database. Until then a row simply has none. */
export type CardStore = ScoredStore & Partial<Pick<ListedStore, "image" | "rating" | "reviewCount">>;

/** Fewer ratings than this say too little to show a number. */
const MIN_RATINGS = 5;

/**
 * One store in the results. Closed, it answers what people compare: which one, is it open,
 * how far, and how to get there. Everything else is behind one control that says what it holds.
 */
export function StoreCard({ store, number, place, region, local, selected, open, fade, onPick, onToggle }: {
  store: CardStore;
  /** Its place in the list, which is the number of its marker on the map. */
  number: number;
  /** What tells it apart when another result has the same name. */
  place?: StorePlace;
  /** Name the state too, because the results cross a state line. */
  region?: boolean;
  local?: boolean;
  selected: boolean;
  open: boolean;
  /** Fade the details in when they open. */
  fade?: boolean;
  /** The row itself was clicked, outside any link or button. */
  onPick: () => void;
  onToggle: () => void;
}) {
  const t = useTranslations("ui");
  const l = useTranslations("listing");
  const locale = useLocale();
  const id = useId();
  const name = storeLabel(store);
  const scored = hasNeighborhoodBaseline(store.score);
  const listed = parseHours(store.openingHours) !== null;
  const rated = !!store.rating && (store.reviewCount ?? 0) >= MIN_RATINGS;
  const town = [store.locality, region && store.region].filter(Boolean).join(", ");
  // What the heading already says is not said again.
  const address = place?.is === "street" ? town : place?.is === "locality" ? store.street : [store.street, town].filter(Boolean).join(", ") || store.address;
  const inside = `${listed ? "h" : ""}${store.phone ? "p" : ""}${scored ? "s" : ""}` || "other";
  const full = [name, place?.text ?? store.street].filter(Boolean).join(", ");

  const pick = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest("a, button, input, select, textarea, label, [data-store-panel], [data-slot=popover-content]")) return;
    if (window.getSelection()?.isCollapsed === false) return;
    onPick();
  };

  return (
    <article data-store-card data-store-id={store.id} data-selected={selected || undefined} aria-current={selected || undefined} onClick={pick}
      className={cn("relative scroll-mt-1 px-4 pt-3 pb-1.5 transition-colors sm:px-5", selected ? "bg-accent [--surface:var(--accent)] [--track:color-mix(in_oklch,var(--foreground)_15%,var(--accent))]" : "[@media(hover:hover)]:hover:bg-accent/50")}>
      <div className="flex items-start gap-x-3">
        {/* Only beside the map. On a phone the two are never on screen together. */}
        <span aria-hidden className={cn("tabular flex size-6 shrink-0 items-center justify-center rounded-full border text-[0.8125rem] leading-none font-semibold transition-colors max-lg:hidden", selected ? "border-foreground bg-foreground text-background" : "border-foreground/50")}>{formatCount(number, locale)}</span>
        <div className="min-w-0 flex-1">
          <h3 className="type-row relative w-fit break-words"><StoreTitle store={store} place={place?.text} /></h3>
          <div className="mt-0.5 flex items-start justify-between gap-x-3">
            <p className="min-w-0 text-[0.9375rem] leading-snug text-muted-foreground">
              <span className="tabular text-foreground">{formatDistance(store.distanceMiles, locale)}</span>
              {address && <> · <bdi data-store-address dir="ltr" className="break-words">{address}</bdi></>}
              {store.facilityType === "outlet" && !/outlet/i.test(name) && <> · {t("outlet")}</>}
            </p>
            {/* The tap area reaches down over the day bar, away from the name above it. */}
            {scored && <ScoreFigure score={store.score} className="-mb-6 shrink-0 items-start" />}
          </div>
          {(local || rated) && <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[0.9375rem] leading-snug">
            {local && <LocalMark>{t("localShop")}</LocalMark>}
            {rated && <p className="tabular text-muted-foreground">{store.rating!.toLocaleString(locale, { minimumFractionDigits: 1 })} · {l("googleRatingCount", { count: store.reviewCount! })}</p>}
          </div>}
        </div>
        {local && store.image && <StorePhoto src={store.image} alt="" street={store.street} widths={[160, 320]} sizes="6rem" className="w-24 shrink-0 rounded-xl" />}
      </div>
      <div data-store-hours={listed ? "listed" : "unknown"} className="mt-1 lg:ps-9"><DayBar hours={store.openingHours} timezone={store.timezone} /></div>
      {/* Directions moves to its own line when the longest word beside it no longer fits, as in very large text. */}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 lg:ps-9">
        <button type="button" data-store-toggle aria-expanded={open} aria-controls={`${id}-panel`} onClick={onToggle}
          className="press -ms-1 inline-flex min-h-11 w-min grow items-center gap-1.5 lg:pointer-fine:min-h-9 rounded-lg px-1 text-start text-sm leading-snug text-muted-foreground hover:text-foreground">
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 transition-transform duration-base", open && "rotate-180")} />
          <span>{t("cardDetails", { has: inside })}<span className="sr-only">, {full}</span></span>
        </button>
        <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "shrink-0")}>
          <Navigation aria-hidden className="size-3.5" />{t("directions")}<span className="sr-only">, {full}</span>
        </a>
      </div>
      {open && <Panel id={`${id}-panel`} store={store} fade={fade} />}
    </article>
  );
}

function Panel({ id, store, fade }: { id: string; store: CardStore; fade?: boolean }) {
  // Once. Without this it would fade again whenever the list is sorted or its tab is opened.
  const [fading, setFading] = useState(fade);
  const t = useTranslations("ui");
  const l = useTranslations("listing");
  const website = safeWebsiteUrl(store.website);
  const title = "text-[0.9375rem] font-semibold";
  return (
    <div id={id} data-store-panel onAnimationEnd={() => setFading(false)} className={cn("space-y-5 pt-2 pb-4 text-sm leading-normal lg:ps-9", fading && "animate-in fade-in-0 duration-base ease-out")}>
      {(store.phone || website) && <div className="flex flex-wrap gap-x-5 text-[0.9375rem]">
        {store.phone && <a data-store-phone href={telUrl(store.phone)} className="press inline-flex min-h-11 items-center gap-2 underline decoration-border underline-offset-4 hover:decoration-current"><Phone aria-hidden className="size-4 text-muted-foreground" /><span className="sr-only">{t("call")} </span><bdi dir="ltr" className="tabular">{formatPhone(store.phone)}</bdi></a>}
        {website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" className="press inline-flex min-h-11 min-w-0 items-center gap-2 underline decoration-border underline-offset-4 hover:decoration-current"><Globe aria-hidden className="size-4 shrink-0 text-muted-foreground" /><span className="sr-only">{t("website")}: </span><bdi dir="ltr" className="truncate">{prettyDomain(website)}</bdi></a>}
      </div>}
      {parseHours(store.openingHours) && <section>
        <h4 className={title}>{t("weeklyHours")}</h4>
        <div className="mt-1"><HoursChart hours={store.openingHours} timezone={store.timezone} holidays={[]} /></div>
      </section>}
      {evidenceForStore(store).length > 0 && <section>
        <h4 className={title}>{l("details")}</h4>
        <div className="mt-1"><ListingEvidence store={store} /></div>
      </section>}
      <section>
        <h4 className={title}>{l("visitScore")}</h4>
        <div className="mt-1"><ScoreBreakdown score={store.score} /></div>
      </section>
      <section>
        <h4 className={title}>{l("listingInfo")}</h4>
        <div className="mt-1 space-y-0.5 text-[0.8125rem] text-muted-foreground"><ListingSource store={store} /></div>
        <div className="mt-1"><ReportListing storeId={store.id} storeName={storeLabel(store)} label={l("correction")} /></div>
      </section>
    </div>
  );
}
