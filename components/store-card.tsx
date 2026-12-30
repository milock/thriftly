"use client";

import { hasNeighborhoodBaseline } from "@/lib/scoring";

import { useTranslations, useLocale } from "next-intl";

import { useEffect, useRef } from "react";
import { Navigation, Globe, Phone, ChevronDown, Clock, Store } from "lucide-react";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ScoreDetails } from "@/components/score-details";
import { ListingDetails } from "@/components/listing-details";
import { StoreHours } from "@/components/store-hours";
import {holidayHoursLikely, storeOpenNow} from "@/lib/store-status";
import { scoreTier } from "@/lib/score-color";
import {
  formatDistance,
  directionsUrl,
  safeWebsiteUrl,
  prettyDomain,
  telUrl,
} from "@/lib/format";
import { parseHours, todayHours } from "@/lib/hours";
import { storeHref } from "@/lib/store-link";

interface Props {
  store: ScoredStore;
  rank: number;
  selected: boolean;
  highest?: boolean;
  onSelect: (id: string | null) => void;
}

const ACTION =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-accent active:scale-[0.97]";

export function StoreCard({ store, rank, selected, highest = false, onSelect }: Props) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const scored = hasNeighborhoodBaseline(store.score);
  const tier = scoreTier(store.score.total);
  const week = parseHours(store.openingHours);
  const open = storeOpenNow(store);
  const holiday = holidayHoursLikely(new Date(), store.timezone);
  const today = todayHours(week, new Date(), store.timezone, locale, { closed: t("closed"), allDay: t("allDay") });
  const best = scored && highest;
  const expanded = selected;

  const sub = [store.street, store.locality, store.region].filter(Boolean).join(", ") || store.address;
  const website = store.website;
  const phone = store.phone;
  const directions = directionsUrl(store);
  const page = storeHref(store, locale);

  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "nearest" });
  }, [selected]);

  // Clicking the card toggles its expanded/selected state.
  const toggle = () => onSelect(selected ? null : store.id);

  return (
    <div
      ref={ref}
      data-store-card
      className={cn(
        "group relative scroll-mt-2 overflow-hidden rounded-xl border bg-card text-start outline-none transition-all duration-200",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        selected
          ? "border-brand/60"
          : "border-border hover:border-foreground/30",
      )}
    >
      <div className="relative grid grid-cols-[minmax(0,1fr)_4rem] gap-x-3 gap-y-1 px-4 pb-0 pt-4">
        <button type="button" data-store-toggle aria-label={store.name} aria-expanded={expanded} onClick={toggle} className="absolute inset-0 z-10 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ring" />
        <div className="min-w-0 self-center">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="tabular font-medium">#{rank}</span>
            {best ? (
              <span className="font-medium text-brand">
                {t("bestFind")}
              </span>
            ) : <span>{scored ? t(tier.label) : t("notScored")}</span>}
          </div>
          <h3 className="mt-1 break-words text-[17px] font-semibold leading-snug">
            <bdi>{store.name}</bdi>
          </h3>
        </div>
        <div className="self-start">
          {scored ? <ScoreDetails score={store.score} /> : <span className="flex size-14 items-center justify-center rounded-full bg-muted text-2xl text-muted-foreground" aria-label={t("notScored")}>—</span>}
        </div>
        {sub && <p data-store-address className="col-span-2 break-words text-sm leading-relaxed text-muted-foreground"><bdi dir="ltr">{sub}</bdi></p>}
        <p data-store-hours={week ? "listed" : "unknown"} className={cn("col-span-2 flex items-start gap-1.5 text-sm leading-relaxed", !week && "text-muted-foreground")}>
          <Clock className="mt-1 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          {week ? <span>
            {holiday && <>{t("holidayHours")} · </>}
            {open !== null && <span className={cn("font-medium", open ? "text-brand" : "text-muted-foreground")}>{t(open ? "open" : "closedNow")}</span>}
            {open !== null && today && <> · </>}
            {today && <>{t(holiday ? "usualHours" : "today")}: {today}</>}
          </span> : <span>{t("hoursNotListed")}</span>}
        </p>
        <div className="col-span-2 flex items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {store.facilityType === "outlet" && <><span>{t(store.facilityType)}</span><span aria-hidden>·</span></>}
            <span className="tabular">{t("away", { distance: formatDistance(store.distanceMiles, locale) })}</span>
          </div>
          <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform duration-300",
            expanded && "rotate-180",
          )}
          aria-hidden
          />
        </div>
      </div>

      <div className="px-4 pb-3"><ListingDetails store={store} actions={<><a href={directions} target="_blank" rel="noopener noreferrer" className="me-1 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-foreground px-4 text-[13px] font-medium text-background hover:bg-foreground/90"><Navigation className="size-3.5" aria-hidden />{t("directions")}</a>
        {phone && <a href={telUrl(phone)} className="me-1 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border px-4 text-[13px] font-medium text-foreground hover:bg-accent"><Phone className="size-3.5" aria-hidden />{t("call")}</a>}</>} /></div>
      {expanded && (
        <div className="space-y-3.5 border-t px-4 pb-4 pt-3.5">
          <div className="flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
            {page && <a data-store-page href={page} className={ACTION}><Store className="size-3.5" aria-hidden />{t("storePage")}</a>}
            {safeWebsiteUrl(website) && (
              <a data-store-website href={safeWebsiteUrl(website)!} target="_blank" rel="noopener noreferrer" className={ACTION}>
                <Globe className="size-3.5" />
                <span className="max-w-[10rem] truncate">{prettyDomain(website!)}</span>
              </a>
            )}
            {week && <StoreHours week={week} timezone={store.timezone} />}
          </div>
        </div>
      )}
    </div>
  );
}
