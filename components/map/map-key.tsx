"use client";

import { ChevronUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { holidayHoursLikely, storeOpenNow } from "@/lib/store-status";
import type { ScoredStore } from "@/lib/types";
import { StoreMark, type Look } from "./store-marker";

/** What the marks mean, with the counts in words. On a phone the first line is enough and the rest opens above it. */
export function MapKey({ stores, hasLocal, now, folded }: { stores: readonly ScoredStore[]; hasLocal: boolean; now: Date | null; folded: boolean }) {
  const t = useTranslations("ui");
  const directory = useTranslations("directory");
  const locale = useLocale();
  if (!stores.length) return null;
  const holiday = !!now && stores.every(store => holidayHoursLikely(now, store.timezone));
  const open = now && !holiday ? stores.filter(store => storeOpenNow(store, now)).length : null;
  const count = (key: "mapStores" | "mapOpen" | "mapRest", n: number) => t(key, { n, count: formatCount(n, locale) });
  const item = (look: Look, text: string, square = false) => (
    <span className="flex items-baseline gap-1.5"><StoreMark look={look} local={square} className={`size-2.5 ${square ? "rounded-[3px]" : ""}`} />{text}</span>
  );
  const first = open === null ? item("rest", count("mapStores", stores.length)) : item("open", count("mapOpen", open));
  const rest = [
    open !== null && stores.length > open && item("rest", count("mapRest", stores.length - open)),
    hasLocal && item("rest", directory("mapLocal"), true),
  ].filter(item => !!item);
  // A warning, so it is never folded away.
  const warning = holiday && <span className="text-muted-foreground">{t("holidayHours")}</span>;
  const box = "surface tabular pointer-events-auto rounded-lg text-[13px] leading-5";
  const direction = locale === "ar" ? "rtl" : "ltr";
  if (!folded || !rest.length) return (
    <p dir={direction} data-map-key className={`${box} flex max-w-xl flex-wrap gap-x-4 self-start px-3 py-2`}>
      {first}{warning}{rest.map((item, i) => <span key={i}>{item}</span>)}
    </p>
  );
  return (
    <details dir={direction} data-map-key className={`${box} group/key flex max-w-full flex-col-reverse open:w-full`}>
      <summary className="press grid min-h-11 cursor-pointer list-none content-center rounded-lg px-3 py-1.5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-x-3">{first}<ChevronUp aria-hidden className="size-4 text-muted-foreground transition-[rotate] duration-base group-open/key:rotate-180" /></span>
        {warning}
      </summary>
      <div className="grid gap-1 px-3 pt-2.5">{rest.map((item, i) => <span key={i}>{item}</span>)}</div>
    </details>
  );
}
