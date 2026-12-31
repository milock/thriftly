"use client";

import { useEffect, useRef } from "react";
import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatCount } from "@/lib/format";
import { PlaceRow } from "./place-link";
import { ShareLine, StateCount } from "./state-row";
import type { StatePlaces } from "./places";

/** Opens the state named in the address, such as /savers#california, and notes in the address which one is open. */
function useStateInAddress() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const show = () => {
      const state = root.current?.querySelector<HTMLDetailsElement>(`details[id="${CSS.escape(window.location.hash.slice(1))}"]`);
      if (!state) return;
      state.open = true;
      state.scrollIntoView({ block: "nearest" });
    };
    show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, []);
  return root;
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
  const root = useStateInAddress();
  const most = Math.max(1, ...states.map(state => state.count));
  const third = Math.ceil(states.length / 3);
  const keep = (slug: string, open: boolean) => {
    const here = window.location.hash === `#${slug}`;
    if (open !== here) window.history.replaceState(window.history.state, "", open ? `#${slug}` : window.location.pathname + window.location.search);
  };
  return (
    <div ref={root} className="grid items-start gap-x-10 sm:grid-cols-3">
      {[0, 1, 2].map(column => (
        <div key={column}>
          {states.slice(column * third, (column + 1) * third).map(({ code, name, slug, count, places }) => (
            <details key={code} id={slug} className="group/state scroll-mt-24" onToggle={event => keep(slug, event.currentTarget.open)}>
              <summary className="relative flex min-h-12 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1 font-medium underline-offset-4 hover:underline"><bdi>{name}</bdi></span>
                <StateCount state={{ code, name, slug, count, places }} />
                <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground transition-transform duration-base group-open/state:rotate-180" />
                <ShareLine share={count / most} />
              </summary>
              <ul className="ps-4 pt-2 pb-4">
                {places.map(place => <li key={place[0]}><PlaceRow place={place} code={code} hub={hub} className="pe-7" /></li>)}
              </ul>
              {chains?.[code] && (
                <p className="type-support flex flex-wrap items-center gap-x-4 pb-3 ps-4 text-muted-foreground">
                  <span>{t("byChain")}</span>
                  {chains[code].map(([id, brand, stores]) => (
                    <Link key={id} href={id === "goodwill" ? `/goodwill/state/${slug}` : `/${id}#${slug}`} prefetch={false} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline sm:pointer-fine:min-h-8"><bdi>{brand}</bdi>&nbsp;<span className="tabular">{formatCount(stores, locale)}</span></Link>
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
