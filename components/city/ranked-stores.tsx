"use client";

import { hasNeighborhoodBaseline } from "@/lib/scoring";

import { ScoreDetails } from "@/components/score-details";
import { ListingDetails } from "@/components/listing-details";
import { useTranslations, useLocale } from "next-intl";
import { useSyncExternalStore } from "react";
import { safeWebsiteUrl, formatDistance, formatPhone, telUrl } from "@/lib/format";
import { parseHours, summarizeWeek } from "@/lib/hours";
import { Navigation, ExternalLink, Clock, Phone } from "lucide-react";
import type { ScoredStore } from "@/lib/types";
import {holidayHoursLikely, storeOpenNow} from "@/lib/store-status";
import { scoreColor } from "@/lib/score-color";
import { nearestFirst } from "@/lib/distance";
import { storeHref } from "@/lib/store-link";

function directionsUrl(s: ScoredStore): string {
  const params = new URLSearchParams({ api: "1", destination: `${s.location.lat},${s.location.lon}` });
  if (s.googlePlaceId) params.set("destination_place_id", s.googlePlaceId);
  return `https://www.google.com/maps/dir/?${params}`;
}

const noSubscription = () => () => {};

/**
 * The stores on a city page, closest first. Each card answers the two questions people
 * arrive with, when it is open and how to get there. The Visit score follows below.
 */
export function RankedStores({ stores, cityName, radiusMiles }: { stores: ScoredStore[]; cityName: string; radiusMiles?: number }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  // "Open now" depends on the clock, and these pages are cached for a day, so it is
  // only worked out in the browser. The weekly hours are part of the page itself.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  const dayNames = t("weekdaysShort").split(" ");
  const number = new Intl.NumberFormat(locale, { numberingSystem: locale === "ar" ? "arab" : "latn" });
  const listed = nearestFirst(stores.filter(s => radiusMiles === undefined || s.distanceMiles <= radiusMiles));
  return (
    <ol className="divide-y divide-border border-y border-border">
      {listed.map(s => {
        const website = safeWebsiteUrl(s.website);
        const open = inBrowser ? storeOpenNow(s) : null;
        const week = parseHours(s.openingHours);
        const page = storeHref(s, locale);
        const addr = [s.street, s.locality, s.region].filter(Boolean).join(", ") || s.address;
        return (
          <li key={s.id} data-store-id={s.id} className="relative py-5">
            <h3 className="break-words text-[17px] font-semibold leading-snug">{page ? <a data-store-page href={page} className="underline decoration-border underline-offset-4 hover:decoration-foreground"><bdi>{s.name}</bdi></a> : <bdi>{s.name}</bdi>}</h3>
            {addr && <p className="mt-1 break-words text-sm leading-relaxed text-muted-foreground"><bdi dir="ltr">{addr}</bdi></p>}
            <p className="text-xs leading-relaxed text-muted-foreground">{t("downtown", { distance: formatDistance(s.distanceMiles, locale), city: cityName })}</p>
            <p data-store-hours={week ? "listed" : "unknown"} className={`mt-2 flex items-start gap-2 leading-relaxed ${week ? "text-[15px] font-medium" : "text-sm text-muted-foreground"}`}>
              <Clock className="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden />
              {week ? <span>
                <span className="sr-only">{t("hours")}: </span>
                {inBrowser && holidayHoursLikely(new Date(), s.timezone) && <>{t("holidayHours")} · </>}
                {open !== null && <><span className={open ? "text-brand" : "text-muted-foreground"}>{t(open ? "open" : "closedNow")}</span> · </>}
                {summarizeWeek(week, locale, dayNames, { closed: t("closedDay"), allDay: t("allDay") })}
              </span> : <span>{t("hoursNotListed")}</span>}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <a href={directionsUrl(s)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-foreground px-5 text-sm font-medium text-background hover:bg-foreground/90"><Navigation className="size-4" aria-hidden />{t("directions")}</a>
              {s.phone && <a data-store-phone href={telUrl(s.phone)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border px-4 text-sm font-medium hover:bg-accent"><Phone className="size-4" aria-hidden /><span className="sr-only">{t("call")} </span><bdi dir="ltr">{formatPhone(s.phone)}</bdi></a>}
              {website && <a data-store-website href={website} target="_blank" rel="noopener noreferrer" aria-label={t("website")} title={t("website")} className="inline-flex size-11 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"><ExternalLink className="size-4" aria-hidden /></a>}
            </div>
            <div className="mt-1">
              <ListingDetails store={s} actions={hasNeighborhoodBaseline(s.score)
                ? <ScoreDetails score={s.score}><span className="inline-flex items-center gap-1.5 pe-5 text-xs"><span className="size-2.5 rounded-full" style={{ backgroundColor: scoreColor(s.score.total) }} aria-hidden />{t("score")} <span className="tabular font-semibold text-foreground">{number.format(Math.round(s.score.total))}</span></span></ScoreDetails>
                : <span className="text-xs">{t("score")}: {t("notScored")}</span>} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
