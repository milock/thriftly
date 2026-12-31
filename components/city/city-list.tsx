"use client";

import { ArrowRight, LocateFixed, Map as MapIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type ReactNode, type SyntheticEvent } from "react";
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
type Saved = { filter: Filter; me: LatLng | null; open: string[]; map?: boolean; scroll?: number };

const opensSunday = (row: CityRow) => !!parseHours(row.hours)?.[6].length;
const textButton = "type-support press inline-flex min-h-11 items-center gap-1.5 font-medium underline decoration-border underline-offset-4 hover:decoration-current aria-disabled:opacity-60 sm:pointer-fine:min-h-8";
const round = (degrees: number) => Math.round(degrees * 1000) / 1000;

/**
 * The stores of a city and the map beside them. The counts above the list answer the
 * question that brought the visitor, and tapping one shows which stores it means.
 *
 * The map is drawn on the server and passed in, so its layout code stays off the page.
 * Rows and markers find each other through data attributes instead of React state.
 */
export function CityList({ rows, city, brand, map, search, heading, total, children }: {
  rows: CityRow[];
  city: string;
  /** On a page about one brand its name is not repeated on every row. */
  brand?: string;
  map: ReactNode;
  /** The search page with this city and these brands. */
  search: string;
  heading: string;
  /** How many stores there are in all, when the list has only the best of them. */
  total: number;
  /** Shown under the list, in its column. */
  children?: ReactNode;
}) {
  const t = useTranslations("pages");
  const ui = useTranslations("ui");
  const thrift = useTranslations("thrift");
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

  const kept = useRef<Saved>({ filter: "all", me: null, open: [] });
  const entry = useRef<object>({});
  const save = useCallback((next: Partial<Saved>) => {
    Object.assign(kept.current, next);
    // A marker's link makes a history entry with no state. It gets the page's own, because
    // Next reloads the page on the way back to an entry it does not recognize.
    entry.current = window.history.state ?? entry.current;
    window.history.replaceState({ ...entry.current, cityList: kept.current }, "");
  }, []);
  /** The day bars draw once, on arrival. After that, moving or showing a row must not draw them again. */
  const settle = () => area.current?.setAttribute("data-settled", "");
  // Before the first paint after loading, so the list does not visibly change length.
  useLayoutEffect(() => {
    entry.current = window.history.state ?? {};
    const saved: Saved | undefined = window.history.state?.cityList;
    if (!saved) return;
    const { scroll, ...list } = saved;
    save(list);
    if (list.filter === "all" && !list.me && !list.open.length && !list.map) return;
    settle();
    // The server cannot know the history entry, so the first render has to match it without.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (list.filter !== "all") setFilter(list.filter);
    if (list.me) setMe(list.me);
    if (list.map) setMapShown(true);
    for (const id of list.open) area.current?.querySelector<HTMLDetailsElement>(`[data-store-id="${CSS.escape(id)}"] details`)?.setAttribute("open", "");
    // The browser restored the position in the full list. This one is another length.
    if (scroll !== undefined) requestAnimationFrame(() => window.scrollTo({ top: scroll, behavior: "instant" }));
  }, [save]);
  useEffect(() => {
    const onHash = () => save({});
    const onLeave = () => window.history.replaceState({ ...window.history.state, cityList: { ...kept.current, scroll: window.scrollY } }, "");
    window.addEventListener("hashchange", onHash);
    window.addEventListener("pagehide", onLeave);
    return () => { window.removeEventListener("hashchange", onHash); window.removeEventListener("pagehide", onLeave); };
  }, [save]);
  const keepOpen = useCallback(() => save({ open: [...area.current!.querySelectorAll("li[data-store-id]:has(details[open])")].map(row => row.getAttribute("data-store-id")!) }), [save]);
  const choose = (next: Filter) => { settle(); setFilter(next); save({ filter: next }); };

  // The map follows the filter: a store that is not in the list right now steps back.
  const visible = [...shown].join(" ");
  useEffect(() => {
    const ids = new Set(visible.split(" "));
    for (const pin of area.current!.querySelectorAll("[data-map] .map-pin")) pin.toggleAttribute("data-dim", !ids.has(pin.getAttribute("data-map-marker")!));
  }, [visible]);

  const click = (event: SyntheticEvent) => {
    const on = event.target as Element;
    // A faded marker still leads to its store: the filter that hides the row gives way first.
    const id = on.closest("[data-map-marker]")?.getAttribute("data-map-marker");
    if (id && !shown.has(id)) flushSync(() => choose("all"));
    // Details fade in when somebody opens them, not when they arrive open or their row moves.
    on.closest("summary")?.parentElement?.setAttribute("data-fade", "");
  };

  /** Marks a store in both places while the pointer or the keyboard is on either of them. */
  const point = (on: EventTarget | null) => {
    const store = on instanceof Element ? on.closest("[data-map-marker], li[data-store-id]") : null;
    const id = store?.getAttribute("data-map-marker") ?? store?.getAttribute("data-store-id");
    for (const old of area.current!.querySelectorAll("[data-active]")) old.removeAttribute("data-active");
    if (!id) return;
    for (const match of area.current!.querySelectorAll(`[data-map-marker="${CSS.escape(id)}"], li[data-store-id="${CSS.escape(id)}"]`)) match.setAttribute("data-active", "");
  };

  function locate() {
    if (locating === "asking") return;
    settle();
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
  const order = me ? `${t("orderYou")}${rows.some(row => row.local) && !rows.every(row => row.local) ? `${gap}${t("orderLocal")}` : ""}` : total > rows.length ? thrift("top", { shown: count(rows.length), total: count(total) }) : thrift("order");
  const leftOut = by !== "all" && known.length < rows.length ? t("filterLeftOut", { count: rows.length - known.length }) : "";
  const noneOpen = by === "open" && !!now && !matching.length;
  // The two answers a pressed button cannot give by itself. The rest is a quiet line, and on a phone it waits under the list.
  const loud = noneOpen || locating === "failed";
  const locateLabel = <><LocateFixed aria-hidden />{locating === "asking" ? t("locating") : ui("myLocation")}</>;

  return (
    <div ref={area} onPointerOver={event => point(event.target)} onPointerLeave={() => point(null)} onFocus={event => point(event.target)} onBlur={(event: FocusEvent) => point(event.relatedTarget)}
      onClick={click} onAnimationEnd={event => (event.target as Element).parentElement?.removeAttribute("data-fade")}
      className="mt-4 grid grid-cols-1 items-start gap-x-10 sm:mt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] xl:gap-x-12 [&[data-settled]_.day-bar-left]:animate-none!">
      <h2 className="sr-only">{heading}</h2>
      {several && (
        <div className="min-w-0 border-b border-border pb-3 max-lg:order-first">
          {known.length > 1 && (
            // One line that scrolls on a phone, so a holiday, which has no "Open now", does not change its height.
            <div role="group" aria-label={t("filterStores")} className="-my-1 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 sm:flex-wrap">
              {chip("all", t("filterAll"), rows.length)}
              {!holiday && chip("open", ui("open"), now ? rows.filter(row => matches(row, "open")).length : null, known.length)}
              {chip("sunday", t("filterSunday"), known.filter(opensSunday).length)}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-1 sm:flex-nowrap sm:justify-between sm:gap-5">
            {/* Order and answer share one line, so pressing a filter does not push the list down. */}
            <div className={cn("type-support grid min-w-0 text-muted-foreground *:[grid-area:1/1]", loud ? "pt-1 max-sm:order-last max-sm:w-full" : "max-sm:sr-only")}>
              {!loud && <p aria-hidden className="invisible">{order}</p>}
              <p role="status">
                {locating === "failed" ? t("locationOff", { city })
                  : noneOpen ? <><strong className="type-body block font-medium text-foreground">{t("filterNone")}</strong>{leftOut}</>
                  : by === "all" ? order
                  : <><span className={leftOut && "sr-only"}>{t("filterShown", { value: count(shown.size), count: count(rows.length) })}{leftOut && ". "}</span>{leftOut}</>}
                {locating === "asking" && <span className="sr-only">{gap}{t("locating")}</span>}
              </p>
            </div>
            <div className="contents sm:flex sm:shrink-0 sm:gap-5">
              <button type="button" aria-pressed={!!me} aria-disabled={locating === "asking"} onClick={locate} className={cn(buttonVariants({ variant: me ? "outline" : "brand" }), "aria-disabled:opacity-60 max-sm:h-auto max-sm:min-h-11 max-sm:max-w-full max-sm:grow max-sm:py-2 max-sm:whitespace-normal sm:hidden", me && "border-foreground")}>{locateLabel}</button>
              <button type="button" aria-pressed={!!me} aria-disabled={locating === "asking"} onClick={locate} className={cn(textButton, "max-sm:hidden [&_svg]:size-4")}>{locateLabel}</button>
              <button type="button" aria-expanded={mapShown} aria-controls="city-map" onClick={() => { setMapShown(!mapShown); save({ map: !mapShown }); }} className={cn(buttonVariants({ variant: "outline" }), "max-sm:grow sm:h-9 lg:hidden")}><MapIcon aria-hidden />{t(mapShown ? "hideDotMap" : "showDotMap")}</button>
            </div>
          </div>
        </div>
      )}
      {/* The list comes before the map for the keyboard, which would otherwise pass every marker first. */}
      <div className="min-w-0 lg:col-start-1">
        <ol className={ROWS}>
          {ordered.map(row => <CityStoreRow key={row.id} row={row} city={city} alone={rows.length === 1} fromYou={!!me} hidden={!shown.has(row.id)} hideName={row.streetLeads && row.name === brand} onToggle={keepOpen} />)}
        </ol>
        {several && <p className="type-support mt-4 text-muted-foreground sm:hidden">{!noneOpen && leftOut ? `${leftOut}${gap}` : ""}{order}</p>}
        {children}
      </div>
      <div id="city-map" data-map className={cn("max-lg:py-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1", several && "max-lg:order-first", several && !mapShown && "max-lg:hidden",
        "[&_.map-pin[data-active]]:z-10 [&_.map-pin[data-active]]:border-foreground [&_.map-pin[data-active]]:bg-foreground [&_.map-pin[data-active]]:text-background [&_.map-pin[data-dim]:not([data-active])]:opacity-25")}>
        {map}
        <Link href={search} className={cn(buttonVariants({ variant: "outline" }), "mt-3 w-full")}>{t("streetMap")}<ArrowRight aria-hidden className="rtl:rotate-180" /></Link>
      </div>
    </div>
  );
}
