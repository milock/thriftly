"use client";

import { forwardRef, useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Navigation, X } from "lucide-react";
import { DayBar } from "@/components/day-bar";
import { ScoreBreakdown } from "@/components/score-breakdown";
import { buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { directionsUrl, formatCount, formatDistance } from "@/lib/format";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { storeHref, storeLabel } from "@/lib/store-link";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StoreMark } from "./store-marker";
import type { Size } from "./view";

/** The store in hand: what a closed card in the list says, and nothing more. */
export const StorePanel = forwardRef<HTMLDivElement, {
  store: ScoredStore; number: number; local: boolean;
  /** Another store on this map has the same name, so the street has to tell them apart. */
  shared: boolean;
  /** A small phone: everything in one hand's height. */
  low?: boolean;
  /** A phone on its side: the name and the street fit on one line. */
  wide?: boolean;
  /** The map it floats over, which it may not outgrow. */
  most?: Size | null;
  onClose: () => void; className?: string;
}>(function StorePanel({ store, number, local, shared, low, wide, most, onClose, className }, ref) {
  const t = useTranslations("ui");
  const listing = useTranslations("listing");
  const directory = useTranslations("directory");
  const locale = useLocale();
  const nameId = useId();
  const name = storeLabel(store).trim();
  const street = store.street || store.address;
  const area = store.neighborhood || (store.street ? store.locality : undefined);
  const lead = shared && !!street;
  const href = storeHref(store, locale);
  const strong = cn("type-row", href && "underline decoration-foreground/30 underline-offset-4 group-hover/name:decoration-current");
  // The lines follow the panel's direction. Only the words inside keep their own.
  const line = wide ? "" : "block";
  const heading = (
    <>
      <span className={lead ? cn("text-[0.9375rem] leading-snug font-medium", line) : cn(strong, line)}><bdi id={nameId}>{name}</bdi></span>
      {lead && <>{wide && <span aria-hidden> · </span>} <span className={cn(line, "break-words")}><bdi dir="ltr" className={strong}>{street}</bdi></span></>}
    </>
  );
  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={nameId}
      tabIndex={-1}
      data-map-still
      data-store-panel={store.id}
      dir={locale === "ar" ? "rtl" : "ltr"}
      style={most ? { maxWidth: most.width - 80, maxHeight: most.height - 180 } : undefined}
      className={cn("surface-raised @container overflow-y-auto overscroll-contain text-start outline-none", low ? "p-3" : "p-4", className)}
    >
      {/* With very large text the name takes a row of its own. */}
      <div className="flex items-start justify-between gap-x-3 @max-[13rem]:flex-wrap">
        <StoreMark look="selected" local={local} className="mt-px size-7 text-[13px]">{formatCount(number, locale)}</StoreMark>
        <h3 className="min-w-0 flex-1 break-words @max-[13rem]:order-last @max-[13rem]:mt-1 @max-[13rem]:basis-full">
          {href ? <a href={href} data-store-page className="group/name block">{heading}</a> : heading}
        </h3>
        <button type="button" aria-label={t("close")} onClick={onClose} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-my-2 -me-2 text-muted-foreground")}>
          <X aria-hidden />
        </button>
      </div>
      <p className="type-support mt-1 break-words text-muted-foreground">
        {[!lead && street, area].filter(Boolean).map((part, i) => <span key={i}><bdi dir="ltr">{part}</bdi> · </span>)}
        <span className="tabular whitespace-nowrap">{t("away", { distance: formatDistance(store.distanceMiles, locale) })}</span>
        {local && <> · <span className="font-medium whitespace-nowrap text-foreground">{directory("mapLocal")}</span></>}
      </p>
      <DayBar hours={store.openingHours} timezone={store.timezone} className={low ? "mt-2" : "mt-3"} />
      <div className={cn("flex flex-wrap items-center gap-x-2", low ? "mt-2.5" : "mt-4")}>
        <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants(), "grow")}>
          <Navigation aria-hidden />{t("directions")}
        </a>
        {hasNeighborhoodBaseline(store.score) && (
          <Popover>
            <PopoverTrigger aria-label={listing("openScore", { score: Math.round(store.score.total) })} className={cn(buttonVariants({ variant: "ghost" }), "max-w-full gap-1.5 px-2.5 font-normal text-muted-foreground")}>
              {t("score")} <span className="tabular font-medium text-foreground">{formatCount(Math.round(store.score.total), locale)}</span>
              <ChevronDown aria-hidden className="size-3.5!" />
            </PopoverTrigger>
            <PopoverContent align="end" className="max-h-[min(var(--available-height),75vh,36rem)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto">
              <PopoverTitle>{listing("visitScore")}</PopoverTitle>
              <ScoreBreakdown score={store.score} />
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  );
});
