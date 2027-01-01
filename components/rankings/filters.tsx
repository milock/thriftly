"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { RANKING_PAGE, rankingPath, type RankingQuery } from "@/lib/ranking-query";
import { cn } from "@/lib/utils";

type Choice = [value: string, name: string];
type Key = "state" | "city" | "area" | "shop" | "type" | "by" | "ratings";
export type RankingField = { key: Key; label: string; choices: Choice[] };

/**
 * The list and what narrows it. Each choice changes the address, so a list can be shared and
 * Back undoes it. A phone shows the order and the state, and keeps the rest behind one button.
 */
export function RankingFilters({ query, fields, words, children }: {
  query: RankingQuery;
  fields: RankingField[];
  words: { highest: string; lowest: string; order: string; more: string };
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const extra = fields.filter(({ key }) => key !== "state");
  const active = extra.filter(({ key, choices }) => String(query[key] ?? "") !== choices[0][0] && !(key === "ratings" && query.ratings === 25)).length;
  const [open, setOpen] = useState(active > 0);
  const go = (patch: Partial<RankingQuery>) => start(() => router.replace(rankingPath({ ...query, show: RANKING_PAGE, ...patch }), { scroll: false }));
  const change = (key: Key, value: string) => go(
    key === "ratings" ? { ratings: Number(value) }
      : { [key]: value || undefined, ...(key === "state" ? { city: undefined, area: undefined } : key === "city" ? { area: undefined } : {}) });
  const field = ({ key, label, choices }: RankingField) => (
    <div key={key} className="type-support min-w-0">
      <label htmlFor={`ranking-${key}`} className="text-muted-foreground">{label}</label>
      {/* The system's own list: a phone shows fifty states better than we can. */}
      <span className="relative mt-1 block">
        <select id={`ranking-${key}`} name={key} value={String(query[key] ?? "")} onChange={event => change(key, event.target.value)} className="h-11 w-full min-w-0 cursor-pointer appearance-none truncate rounded-lg border border-input bg-card ps-3 pe-9 text-base text-foreground transition-colors hover:bg-accent sm:text-sm">
          {choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      </span>
    </div>
  );
  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-x-12 gap-y-6 lg:mt-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="grid grid-cols-1 gap-4 [@media(min-height:44rem)]:lg:sticky [@media(min-height:44rem)]:lg:top-22">
        <div role="group" aria-label={words.order} className="grid grid-cols-2 gap-1 rounded-xl bg-track p-1">
          {[false, true].map(lowest => (
            <button key={String(lowest)} type="button" aria-pressed={query.lowest === lowest} onClick={() => go({ lowest })} className="press min-h-11 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card dark:aria-pressed:bg-foreground/15 aria-pressed:text-foreground aria-pressed:shadow-sm">
              {lowest ? words.lowest : words.highest}
            </button>
          ))}
        </div>
        {fields.filter(({ key }) => key === "state").map(field)}
        <button type="button" aria-expanded={open} aria-controls="ranking-filters" onClick={() => setOpen(!open)} className={cn(buttonVariants({ variant: "outline" }), "lg:hidden")}>
          <SlidersHorizontal aria-hidden />{active ? `${words.more} (${active})` : words.more}
        </button>
        <div id="ranking-filters" className={cn("grid-cols-1 gap-4 min-[24rem]:grid-cols-2 lg:grid lg:grid-cols-1", open ? "grid" : "hidden")}>{extra.map(field)}</div>
      </div>
      <div aria-busy={pending} className={cn("min-w-0 transition-opacity duration-base", pending && "opacity-50")}>{children}</div>
    </div>
  );
}
