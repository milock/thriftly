import { useLocale, useTranslations } from "next-intl";
import { OpenToday } from "@/components/open-today";
import { LocalMark } from "@/components/store-page/local-mark";
import { buttonVariants } from "@/components/ui/button";
import { directionsUrl } from "@/lib/format";
import { storeHref } from "@/lib/store-link";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { townName } from "@/lib/towns";
import { stateOf } from "./data";

/**
 * A handful of stores in full: where, whether it is open, and the way there. For chains and
 * states small enough that a list of cities would only be a detour.
 *
 * `lead` is what tells the stores apart: the town across a chain, the street inside a state,
 * the name for local shops: with its street inside a city, with its town ("shop") across a state.
 */
export function StoreRows({ stores, lead, anchors = {}, className }: {
  stores: readonly ScoredStore[];
  lead: "town" | "street" | "name" | "shop";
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
        const [title, detail] = lead === "town" ? [`${town}, ${code}`, store.street] : lead === "street" ? [store.street ?? town, store.street ? `${town}, ${code}` : ""] : [store.name, lead === "shop" ? town : store.street];
        const place = [title, detail].filter(Boolean).join(", ");
        // The second line is inside the link too: three stores in one city would otherwise share a name.
        const name = <>
          {lead !== "name" && lead !== "shop" && <span className="sr-only">{store.name}, </span>}
          <bdi className="group-hover:underline">{title}</bdi>
          {detail && <><span className="sr-only">, </span><span className="type-support block font-normal tracking-normal text-muted-foreground"><bdi>{detail}</bdi></span></>}
        </>;
        return (
          <li key={store.id} id={stateOf(stores[i - 1] ?? {}) === code ? undefined : anchors[code]} className="scroll-mt-20 group relative flex gap-3 border-b border-border py-3.5 has-[h3_a:active]:bg-track">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="min-w-0 flex-[1_1_8rem]">
                  <h3 className="type-row">{href ? <a href={href} className="underline-offset-4 after:absolute after:inset-0">{name}</a> : name}</h3>
                  {(lead === "name" || lead === "shop") && <LocalMark className="type-support mt-0.5">{d("localShop")}</LocalMark>}
                </div>
                <a href={directionsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`${t("directions")}: ${place}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "z-10")}>{t("directions")}</a>
              </div>
              <OpenToday hours={store.openingHours} timezone={store.timezone} className="mt-1" />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
