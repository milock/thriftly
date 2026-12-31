"use client";

import { useLocale, useTranslations } from "next-intl";
import { Navigation } from "lucide-react";
import { DayBar } from "@/components/day-bar";
import { ScoreFigure } from "@/components/score-details";
import { StoreTitle } from "@/components/store-title";
import { buttonVariants } from "@/components/ui/button";
import { directionsUrl, formatDistance } from "@/lib/format";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import type { ScoredStore } from "@/lib/types";

/** The store picked on a map: its name, which opens its page, whether it is open, and the way there. */
export function StorePeek({ store, titleId, className }: { store: ScoredStore; titleId?: string; className?: string }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const address = store.street || store.address;
  return <div className={className}>
    <p id={titleId} className="type-row break-words"><StoreTitle store={store} /></p>
    <p className="mt-0.5 text-sm leading-snug text-muted-foreground"><span className="tabular text-foreground">{formatDistance(store.distanceMiles, locale)}</span>{address && <> · <bdi dir="ltr">{address}</bdi></>}</p>
    <DayBar hours={store.openingHours} timezone={store.timezone} className="mt-1" />
    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3">
      {hasNeighborhoodBaseline(store.score) ? <ScoreFigure score={store.score} /> : <span className="text-sm text-muted-foreground">{t("notScored")}</span>}
      <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "sm" })}>
        <Navigation aria-hidden className="size-3.5" />{t("directions")}
      </a>
    </div>
  </div>;
}
