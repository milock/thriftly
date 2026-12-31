import { useLocale, useTranslations } from "next-intl";
import { DayBar } from "@/components/day-bar";
import { LocalMark } from "@/components/store-page/local-mark";
import { buttonVariants } from "@/components/ui/button";
import { directionsUrl, formatCount } from "@/lib/format";
import { storeHref } from "@/lib/store-link";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { stateOf, townName } from "./data";

/** Twenty full-width bars under each other outweigh the places they belong to. Here the bar is short and sits before the words. On a holiday the words need its room, and it has no time left to show. */
const BAR = "mt-1.5 *:@xs:flex-row *:@xs:items-center *:@xs:gap-x-3 [&>div>div]:@xs:w-20 [&>div>div]:@xs:shrink-0 [&[data-day-bar=holiday]>div>div]:hidden";

/**
 * A handful of stores in full: where, whether it is open, and the way there. For chains and
 * states small enough that a list of cities would only be a detour.
 *
 * `lead` is what tells the stores apart: the town across a chain, the street inside a state,
 * the name for local shops.
 */
export function StoreRows({ stores, lead, numbered, anchors = {}, className }: {
  stores: readonly ScoredStore[];
  lead: "town" | "street" | "name";
  numbered?: boolean;
  /** The address part of each state, given to its first store, so /buffalo-exchange#texas lands there. */
  anchors?: Record<string, string>;
  className?: string;
}) {
  const t = useTranslations("ui");
  const d = useTranslations("directory");
  const locale = useLocale();
  return (
    <ul className={className}>
      {stores.map((store, i) => {
        const code = stateOf(store) ?? "", town = townName(store.locality, code), href = storeHref(store, locale);
        const [title, detail] = lead === "town" ? [`${town}, ${code}`, store.street] : lead === "street" ? [store.street ?? town, store.street ? `${town}, ${code}` : ""] : [store.name, store.street];
        const place = [title, detail].filter(Boolean).join(", ");
        // The second line is inside the link too: three stores in one city would otherwise share a name.
        const name = <>
          {lead !== "name" && <span className="sr-only">{store.name}, </span>}
          <bdi className="group-hover:underline group-data-linked:underline">{title}</bdi>
          {detail && <><span className="sr-only">, </span><span className="type-support block font-normal tracking-normal text-muted-foreground"><bdi>{detail}</bdi></span></>}
        </>;
        return (
          <li key={store.id} id={stateOf(stores[i - 1] ?? {}) === code ? undefined : anchors[code]} data-place={store.id} className="scroll-mt-20 group relative flex gap-3 border-b border-border py-3.5 has-[h3_a:active]:bg-track">
            {numbered && <span aria-hidden className="tabular mt-px flex size-6.5 shrink-0 items-center justify-center rounded-full border border-foreground/50 text-[13px] leading-none font-semibold group-data-linked:bg-foreground group-data-linked:text-background">{formatCount(i + 1, locale)}</span>}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_8rem]">
                  <h3 className="type-row">{href ? <a href={href} className="underline-offset-4 after:absolute after:inset-0">{name}</a> : name}</h3>
                  {lead === "name" && <LocalMark className="type-support mt-0.5">{d("localShop")}</LocalMark>}
                </div>
                <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${t("directions")}: ${place}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "z-10")}>{t("directions")}</a>
              </div>
              <DayBar hours={store.openingHours} timezone={store.timezone} className={BAR} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
