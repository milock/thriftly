"use client";

import { ArrowRight, LocateFixed, Map as MapIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { flushSync } from "react-dom";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { haversineMiles } from "@/lib/distance";
import { markerOpen } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { localFirst } from "@/lib/local-shops";
import { holidayHoursLikely } from "@/lib/store-status";
import type { LatLng } from "@/lib/types";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";
import { CityStoreRow, ROWS } from "./city-row";
import type { CityRow } from "./rows";

type Filter = "all" | "open" | "sunday";
/** Kept on the history entry, so Back returns to the same list with the same rows open. It never leaves the browser. */
type Saved = { filter: Filter; me: LatLng | null; open: string[] };

const opensSunday = (row: CityRow) => !!parseHours(row.hours)?.[6].length;
const textButton = "type-support press inline-flex min-h-11 items-center gap-1.5 font-medium underline decoration-border underline-offset-4 hover:decoration-current disabled:opacity-60 sm:pointer-fine:min-h-8";
const round = (degrees: number) => Math.round(degrees * 1000) / 1000;

/**
 * The stores of a city and the map beside them. The counts above the list answer the
 * question that brought the visitor, and tapping one shows which stores it means.
 *
 * The map is drawn on the server and passed in, so its layout code stays off the page.
 * Rows and markers find each other through data attributes instead of React state.
 */
export function CityList({ rows, city, brand, map, search, heading, children }: {
  rows: CityRow[];
  city: string;
  /** On a page about one brand its name is not repeated on every row. */
  brand?: string;
  map: ReactNode;
  /** The search page with this city and these brands. */
  search: string;
  heading: string;
  /** Shown under the list, in its column. */
  children?: ReactNode;
}) {
  const t = useTranslations("pages");
  const ui = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  const [filter, setFilter] = useState<Filter>("all");
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState<"idle" | "asking" | "failed">("idle");
  const [mapShown, setMapShown] = useState(false);
  const area = useRef<HTMLDivElement>(null);

  const known = rows.filter(row => row.hours);
  const holiday = !!now && known.length > 0 && known.every(row => holidayHoursLikely(now, row.zone));
  const matches = (row: CityRow, by: Filter) => by === "all" || (by === "sunday" ? opensSunday(row) : !!now && markerOpen(row.hours, row.zone, now));
  const by = filter === "open" && holiday ? "all" : filter;
  const matching = rows.filter(row => matches(row, by));
  // With nothing open, an empty list helps nobody. The stores with hours stay and say when they open.
  const shown = new Set((matching.length ? matching : known).map(row => row.id));
  const ordered = useMemo(() => {
    if (!me) return rows;
    const away = rows.map(row => ({ ...row, miles: haversineMiles(me, row.at) })).sort((a, b) => a.miles - b.miles);
    return localFirst(away, row => row.miles, row => row.local);
  }, [rows, me]);

  const save = useCallback((next: Partial<Saved>) => {
    const { cityList, ...rest } = window.history.state ?? {};
    window.history.replaceState({ ...rest, cityList: { filter: "all", me: null, open: [], ...cityList, ...next } }, "");
  }, []);
  useEffect(() => {
    const saved: Saved | undefined = window.history.state?.cityList;
    if (!saved) return;
    // The server cannot know the history entry, so the first render has to match it without.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved.filter !== "all") setFilter(saved.filter);
    if (saved.me) setMe(saved.me);
    for (const id of saved.open) area.current?.querySelector<HTMLDetailsElement>(`[data-store-id="${CSS.escape(id)}"] details`)?.setAttribute("open", "");
  }, []);
  const keepOpen = useCallback(() => save({ open: [...area.current!.querySelectorAll("li[data-store-id]:has(details[open])")].map(row => row.getAttribute("data-store-id")!) }), [save]);
  const choose = (next: Filter) => { setFilter(next); save({ filter: next }); };

  // The map follows the filter: a store that is not in the list right now steps back.
  const visible = [...shown].join(" ");
  useEffect(() => {
    const ids = new Set(visible.split(" "));
    for (const pin of area.current!.querySelectorAll("[data-map] .map-pin")) pin.toggleAttribute("data-dim", !ids.has(pin.getAttribute("data-map-marker")!));
  }, [visible]);

  /** A faded marker still leads to its store: the filter that hides the row gives way first. */
  const reveal = (event: SyntheticEvent) => {
    const id = (event.target as Element).closest("[data-map-marker]")?.getAttribute("data-map-marker");
    if (id && !shown.has(id)) flushSync(() => choose("all"));
  };

  /** Marks a store in both places while the pointer or the keyboard is on either of them. */
  const point = (event: SyntheticEvent) => {
    const on = (event.target as Element).closest("[data-map-marker], li[data-store-id]");
    const id = on?.getAttribute("data-map-marker") ?? on?.getAttribute("data-store-id");
    for (const old of area.current!.querySelectorAll("[data-active]")) old.removeAttribute("data-active");
    if (!id) return;
    for (const match of area.current!.querySelectorAll(`[data-map-marker="${CSS.escape(id)}"], li[data-store-id="${CSS.escape(id)}"]`)) match.setAttribute("data-active", "");
  };

  function locate() {
    if (me) { setMe(null); save({ me: null }); return; }
    if (!navigator.geolocation) { setLocating("failed"); return; }
    setLocating("asking");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const here = { lat: round(coords.latitude), lon: round(coords.longitude) };
      setLocating("idle"); setMe(here); save({ me: here });
    }, () => setLocating("failed"), { timeout: 10_000, maximumAge: 300_000 });
  }

  const count = (n: number) => formatCount(n, locale);
  const several = rows.length > 3;
  const chip = (value: Filter, label: string, n: number | null, room = n) => (
    <button key={value} type="button" aria-pressed={by === value} onClick={() => choose(value)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 aria-pressed:border-foreground aria-pressed:bg-secondary")}>
      {label}
      {/* The prerendered page cannot know how many are open, so it only keeps the room. */}
      <span className={cn("tabular text-muted-foreground", n === null && "invisible")}>{count(n ?? room ?? 0)}</span>
    </button>
  );
  // Chinese sets no space between sentences.
  const gap = locale.startsWith("zh") ? "" : " ";
  const order = `${me ? t("orderYou") : t("orderCenter", { city })}${rows.some(row => row.local) && !rows.every(row => row.local) ? `${gap}${t("orderLocal")}` : ""}`;
  const leftOut = rows.length - known.length;

  return (
    <div ref={area} onPointerOver={point} onFocus={point} onPointerLeave={point} onClick={reveal} className="mt-5 grid items-start gap-x-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] xl:gap-x-12">
      <h2 className="sr-only">{heading}</h2>
      {several && (
        <div className="border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {known.length > 1 && (
              <div role="group" aria-label={t("filterStores")} className="flex flex-wrap gap-2">
                {chip("all", t("filterAll"), rows.length)}
                {!holiday && chip("open", ui("open"), now ? rows.filter(row => matches(row, "open")).length : null, known.length)}
                {chip("sunday", t("filterSunday"), known.filter(opensSunday).length)}
              </div>
            )}
          </div>
          {/* On a phone the way to the closest store comes first, and the note on the order goes under the list. */}
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-1 sm:justify-between">
            <p className="type-support text-muted-foreground max-sm:hidden">{order}</p>
            <div className="contents sm:flex sm:gap-5">
              <button type="button" aria-pressed={!!me} disabled={locating === "asking"} onClick={locate} className={cn(buttonVariants({ variant: me ? "outline" : "brand" }), "max-sm:grow sm:hidden", me && "border-foreground")}><LocateFixed aria-hidden />{ui("myLocation")}</button>
              <button type="button" aria-pressed={!!me} disabled={locating === "asking"} onClick={locate} className={cn(textButton, "max-sm:hidden")}><LocateFixed className="size-4" aria-hidden />{ui("myLocation")}</button>
              <button type="button" aria-expanded={mapShown} aria-controls="city-map" onClick={() => setMapShown(on => !on)} className={cn(buttonVariants({ variant: "outline" }), "max-sm:grow sm:h-9 lg:hidden")}><MapIcon aria-hidden />{t(mapShown ? "hideDotMap" : "showDotMap")}</button>
            </div>
          </div>
          <p role="status" className="type-support text-muted-foreground empty:hidden">
            {locating === "failed" ? t("locationOff", { city }) : by === "all" ? me && <span className="sr-only">{t("orderYou")}</span> : (
              <>{by === "open" && now && !matching.length ? `${t("filterNone")}${gap}` : `${t("filterShown", { value: count(shown.size), count: count(rows.length) })}${leftOut > 0 ? " · " : ""}`}{leftOut > 0 && t("filterLeftOut", { count: leftOut })}</>
            )}
          </p>
          {by !== "all" && <button type="button" onClick={() => choose("all")} className={textButton}>{t("filterClear")}</button>}
        </div>
      )}
      <div id="city-map" data-map className={cn("max-lg:py-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1", several ? !mapShown && "max-lg:hidden" : "max-lg:order-last",
        "[&_.map-pin[data-active]]:z-10 [&_.map-pin[data-active]]:border-foreground [&_.map-pin[data-active]]:bg-foreground [&_.map-pin[data-active]]:text-background [&_.map-pin[data-dim]:not([data-active])]:opacity-25")}>
        {map}
        {several && <Link href={search} className={cn(buttonVariants({ variant: "outline" }), "mt-3 w-full sm:hidden")}>{t("streetMap")}<ArrowRight aria-hidden className="rtl:rotate-180" /></Link>}
      </div>
      <div className="min-w-0 lg:col-start-1">
        <ol className={ROWS}>
          {ordered.map(row => <CityStoreRow key={row.id} row={row} city={city} alone={rows.length === 1} fromYou={!!me} hidden={!shown.has(row.id)} hideName={row.streetLeads && row.name === brand} onToggle={keepOpen} />)}
        </ol>
        {several && <p className="type-support mt-4 text-muted-foreground sm:hidden">{order}</p>}
        {children}
      </div>
    </div>
  );
}

