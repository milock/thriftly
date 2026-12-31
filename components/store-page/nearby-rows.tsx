import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Navigation, Store } from "lucide-react";
import { formatCount, formatDistance } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { cn } from "@/lib/utils";
import { NearbyStatus } from "./listing-status";

export type NearbyRow = {
  id: string;
  /** What tells this shop from the others: its name, or the street of a chain with many shops. */
  name: string;
  /** The rest: the street or the chain, and the town when that helps. */
  place?: ReactNode;
  miles: number;
  local: boolean;
  /** The store's own page. */
  href?: string | null;
  /** Where the row leads while the store has no page. */
  directions: string;
  /** Matches the marker on a map beside the list. */
  number?: number;
  hours?: string;
  timezone?: string;
  holidays?: number[];
};

/** The arrow stays on the line of the last word. */
function DirectionsName({ name }: { name: string }) {
  const at = name.lastIndexOf(" ") + 1;
  return <bdi>{name.slice(0, at)}<span className="whitespace-nowrap">{name.slice(at)}<Navigation className="ms-2 inline size-4 align-[-0.125em]" aria-hidden /></span></bdi>;
}

/** Other shops around this one, each row one link: to the shop's page, or to directions while it has none. `showUnknown` says so when a shop's hours are not listed. */
export function NearbyRows({ rows, showUnknown, className }: { rows: NearbyRow[]; showUnknown?: boolean; className?: string }) {
  const t = useTranslations("ui");
  const page = useTranslations("store");
  const locale = useLocale();
  // Where only some rows leave for directions, those say so beside the name and the distances stay in line.
  const mixed = rows.some(row => row.href);
  return (
    <ul className={cn("mt-3 grid gap-x-14", className)}>
      {rows.map(({ id, name, place, miles, local, href, directions, number, hours, timezone, holidays = [] }) => (
        <li key={id} data-store-id={id} className="@container">
          <a {...href ? { href, "data-store-page": true } : { href: directions, target: "_blank", rel: "noopener noreferrer" }} className="group -mx-3 flex h-full min-h-14 flex-wrap items-start content-start gap-x-4 @max-[19rem]:gap-y-0.5 rounded-xl px-3 py-2.5 text-[0.9375rem] transition-colors duration-fast hover:bg-foreground/[0.06] active:bg-foreground/[0.1]">
            {number !== undefined && <span className="tabular -me-1 flex size-[26px] shrink-0 items-center justify-center rounded-full border border-foreground/50 bg-card text-[13px] leading-none font-semibold">{formatCount(number, locale)}<span className="sr-only">.</span></span>}
            {/* On the narrowest phones and in very large text, the distance and hours go on a line below the name. */}
            <span className="min-w-0 flex-1 @max-[19rem]:basis-[calc(100%-26px-1rem)]"><span className={cn("block text-base font-medium leading-snug", href && "underline decoration-foreground/25 underline-offset-4 group-hover:decoration-current")}>{mixed && !href ? <DirectionsName name={name} /> : <bdi>{name}</bdi>}</span><span className="flex flex-wrap gap-x-2.5 text-muted-foreground">{place && <bdi dir="ltr" className="rtl:text-right">{place}</bdi>}{local && <span className="inline-flex items-center gap-1 text-foreground"><Store className="size-[1em]" aria-hidden />{page("localShop")}</span>}</span></span>
            <span className={cn("tabular shrink-0 text-end @max-[19rem]:flex @max-[19rem]:w-full @max-[19rem]:flex-wrap @max-[19rem]:gap-x-3 @max-[19rem]:text-start", number !== undefined && "@max-[19rem]:ps-[calc(26px+0.75rem)]")}><span className="flex items-center justify-end gap-2">{t("away", { distance: formatDistance(miles, locale) })}{!mixed && <Navigation className="size-4" aria-hidden />}</span>{showUnknown && !parseHours(hours) ? <span className="block text-muted-foreground">{page("hoursNotListed")}</span> : <NearbyStatus hours={hours} timezone={timezone} holidays={holidays} />}{!href && <span className="sr-only">{t("directions")}</span>}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
