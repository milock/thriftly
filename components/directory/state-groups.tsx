"use client";

import { useLayoutEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PlaceRow } from "./place-link";
import { ShareBar, StateCount } from "./state-row";
import type { StatePlaces } from "./places";
import { PLACES } from "./styles";

/**
 * Which states are open. An address such as /savers#california arrives with that one open:
 * its list carries the id, so the browser opens the row around it before any script runs.
 * The history entry remembers every open one, so Back finds them as they were left. Opening
 * one by hand keeps it out of the address: Back would jump there instead of the old position.
 */
function useOpenStates() {
  const root = useRef<HTMLDivElement>(null);
  const rows = () => [...root.current?.querySelectorAll<HTMLDetailsElement>("details") ?? []];
  const slugOf = (row: HTMLDetailsElement) => row.querySelector("ul")!.id;
  // Before the first paint, so the scroll position the browser restores is still the right one.
  useLayoutEffect(() => {
    const kept: unknown = window.history.state?.openStates;
    if (Array.isArray(kept)) for (const row of rows()) row.open = kept.includes(slugOf(row));
    // For browsers that do not open a row by themselves.
    const show = () => {
      const row = rows().find(row => `#${slugOf(row)}` === window.location.hash);
      if (!row || row.open) return;
      row.open = true;
      row.querySelector("ul")!.scrollIntoView();
    };
    if (!Array.isArray(kept)) show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, []);
  const keep = (row: HTMLDetailsElement) => {
    // The state the address names stays there while it is the last one opened.
    const { hash, pathname, search } = window.location;
    const stale = hash && !(row.open && hash === `#${slugOf(row)}`);
    // The router adds its own part of the state, and learns of the shorter address.
    window.history.replaceState({ finder: window.history.state?.finder, openStates: rows().filter(row => row.open).map(slugOf) }, "", stale ? pathname + search : undefined);
  };
  return { root, keep };
}

/**
 * Every state as a row that opens to its cities. Three columns that grow on their own, so
 * opening one state moves only what is under it. All links are in the HTML from the start.
 */
export function StateGroups({ hub, states, chains }: {
  hub: string;
  states: readonly StatePlaces[];
  /** The way to each chain in the same state: brand id, name and stores, by state code. */
  chains?: Record<string, readonly (readonly [id: string, name: string, count: number])[]>;
}) {
  const locale = useLocale();
  const t = useTranslations("directory");
  const { root, keep } = useOpenStates();
  const ui = useTranslations("ui");
  const most = Math.max(1, ...states.map(state => state.count));
  const third = Math.ceil(states.length / 3);
  return (
    <div ref={root} className={cn(PLACES, "grid grid-cols-1 items-start gap-x-10 sm:grid-cols-3")}>
      {[0, 1, 2].map(column => (
        <div key={column}>
          {states.slice(column * third, (column + 1) * third).map(({ code, name, slug, count, places }) => (
            // The browser opens the state named in the address before React arrives.
            <details key={code} suppressHydrationWarning className="group/state" onToggle={event => keep(event.currentTarget)}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 border-b border-border py-2 active:bg-track [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 font-medium underline-offset-4 hover:underline"><bdi>{name}</bdi></span>
                <ShareBar share={count / most} className="sm:max-lg:hidden" />
                <StateCount state={{ code, name, slug, count, places }} />
                <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-base group-open/state:rotate-180" />
              </summary>
              <ul id={slug} className="scroll-mt-32 ps-4 pe-7 pt-2 pb-4">
                {places.map(place => <PlaceRow key={place[0]} place={place} code={code} hub={hub} />)}
              </ul>
              {hub === "thrift-stores" && <Link href={`/thrift-stores/state/${slug}`} prefetch={false} className="mb-1 ms-4 inline-flex min-h-11 items-center font-medium underline decoration-border underline-offset-4 hover:decoration-current">{t("allIn", { place: name })}</Link>}
              {chains?.[code] && (
                <p className="type-support flex flex-wrap items-center gap-x-4 pb-3 ps-4 text-muted-foreground">
                  <span>{t("byChain")}</span>
                  {chains[code].map(([id, brand, stores]) => (
                    <Link key={id} href={id === "goodwill" ? `/goodwill/state/${slug}` : `/${id}#${slug}`} prefetch={false} aria-label={`${brand} ${ui("mapStores", { n: stores, count: formatCount(stores, locale) })}, ${name}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline sm:pointer-fine:min-h-8"><bdi>{brand}</bdi>&nbsp;<span className="tabular">{formatCount(stores, locale)}</span></Link>
                  ))}
                </p>
              )}
            </details>
          ))}
        </div>
      ))}
    </div>
  );
}
