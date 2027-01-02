"use client";

import { ArrowRight, LocateFixed, Map as MapIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type ReactNode, type SyntheticEvent } from "react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { haversineMiles } from "@/lib/distance";
import { markerOpen } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { parseHours } from "@/lib/hours";
import { localFirst } from "@/lib/local-shops";
import { STORE_KINDS, type StoreKind } from "@/lib/store-kind";
import { holidayHoursLikely } from "@/lib/store-status";
import type { LatLng } from "@/lib/types";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";
import { CityStoreRow, ROWS } from "./city-row";
import { StreetMap, type MapStore } from "@/components/street-map";
import type { CityRow } from "./rows";

type Filter = "all" | "open" | "sunday";
/** Kept on the history entry, so Back returns to the same list with the same rows open. It never leaves the browser. */
type Saved = { filter: Filter; kind?: StoreKind | null; me: LatLng | null; open: string[]; map?: boolean; scroll?: number };

const opensSunday = (row: CityRow) => !!parseHours(row.hours)?.[6].length;
const textButton = "type-support press inline-flex min-h-11 items-center gap-1.5 font-medium underline decoration-border underline-offset-4 hover:decoration-current aria-disabled:opacity-60 sm:pointer-fine:min-h-8";
const round = (degrees: number) => Math.round(degrees * 1000) / 1000;

/**
 * The stores of a city and the map beside them. The counts above the list answer the
 * question that brought the visitor, and tapping one shows which stores it means.
 *
 * The row under the pointer has its pin pointed out, and a filter takes pins away too.
 */
export function CityList({ rows, city, brand, search, heading, total, children }: {
  rows: CityRow[];
  city: string;
  /** On a page about one brand its name is not repeated on every row. */
  brand?: string;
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
  const [kind, setKind] = useState<StoreKind | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState<"idle" | "asking" | "failed">("idle");
  const [mapShown, setMapShown] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);

  const kinds = STORE_KINDS.every(one => rows.some(row => row.kind === one));
  /** The stores the other buttons count and choose from. */
  const pool = kind ? rows.filter(row => row.kind === kind) : rows;
  const known = pool.filter(row => row.hours);
  const holiday = !!now && known.length > 0 && known.every(row => holidayHoursLikely(now, row.zone));
  const matches = (row: CityRow, by: Filter) => by === "all" || (by === "sunday" ? opensSunday(row) : !!now && markerOpen(row.hours, row.zone, now));
  const by = filter === "open" && holiday ? "all" : filter;
  const matching = pool.filter(row => matches(row, by));
  // With nothing open, an empty list helps nobody. The stores with hours stay and say when they open.
  const visible = (matching.length ? matching : known.length ? known : pool).map(row => row.id).join(" ");
  const shown = new Set(visible.split(" "));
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
    if (list.filter === "all" && !list.kind && !list.me && !list.open.length && !list.map) return;
    settle();
    // The server cannot know the history entry, so the first render has to match it without.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (list.filter !== "all") setFilter(list.filter);
    if (list.kind) setKind(list.kind);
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
  const chooseKind = (next: StoreKind | null) => {
    settle(); setKind(next); save({ kind: next });
    // "Open Sundays" with no such antique store would show none. The kind was asked for last, so it wins.
    if (next && !rows.some(row => row.kind === next && matches(row, by))) choose("all");
  };

  const pins = useMemo(() => rows.map((row): MapStore => ({ id: row.id, at: row.at, name: row.name, place: row.street, href: row.page, score: row.score, hours: row.hours, zone: row.zone })), [rows]);

  const click = (event: SyntheticEvent) => {
    const on = event.target as Element;
    // Details fade in when somebody opens them, not when they arrive open or their row moves.
    on.closest("summary")?.parentElement?.setAttribute("data-fade", "");
  };

  /** The store whose row has the pointer or the keyboard. Its pin on the map grows. */
  const point = (on: EventTarget | null) => setActive(on instanceof Element ? on.closest("li[data-store-id]")?.getAttribute("data-store-id") ?? null : null);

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
  /** "All" clears both choices. Any other button that is pressed lets go. */
  const press = (value: Filter | StoreKind) => {
    if (value === "thrift" || value === "antique") chooseKind(kind === value ? null : value);
    else { choose(by === value ? "all" : value); if (value === "all") chooseKind(null); }
  };
  const chip = (value: Filter | StoreKind, label: string, n: number | null, pressed: boolean, room = n) => (
    <button key={value} type="button" aria-pressed={pressed} onClick={() => press(value)} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-2 aria-pressed:border-foreground aria-pressed:bg-secondary")}>
      {label}
      {/* The prerendered page cannot know how many are open, so it only keeps the room. */}
      <span className={cn("tabular text-muted-foreground", n === null && "invisible")}>{count(n ?? room ?? 0)}</span>
    </button>
  );
  // Chinese sets no space between sentences.
  const gap = locale.startsWith("zh") ? "" : " ";
  const order = me ? `${t("orderYou")}${rows.some(row => row.local) && !rows.every(row => row.local) ? `${gap}${t("orderLocal")}` : ""}` : total > rows.length ? kinds ? t("filterShown", { value: count(rows.length), count: count(total) }) : thrift("top", { shown: count(rows.length), total: count(total) }) : thrift("order");
  const leftOut = by !== "all" && known.length < pool.length ? t("filterLeftOut", { count: pool.length - known.length }) : "";
  const noneOpen = by === "open" && !!now && !matching.length;
  // The two answers a pressed button cannot give by itself. The rest is a quiet line, and on a phone it waits under the list.
  const loud = noneOpen || locating === "failed";
  const locateLabel = <><LocateFixed aria-hidden />{locating === "asking" ? t("locating") : ui("myLocation")}</>;

  return (
    <div ref={area} onPointerOver={event => point(event.target)} onPointerLeave={() => point(null)} onFocus={event => point(event.target)} onBlur={(event: FocusEvent) => point(event.relatedTarget)}
      onClick={click} onAnimationEnd={event => (event.target as Element).parentElement?.removeAttribute("data-fade")}
      className="mt-4 grid grid-cols-1 items-start gap-x-10 sm:mt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_minmax(0,27.5rem)] xl:gap-x-12">
      <h2 className="sr-only">{heading}</h2>
      {several && (
        <div className="min-w-0 border-b border-border pb-3 max-lg:order-first">
          {(known.length > 1 || kinds) && (
            // One line that scrolls on a phone, so a holiday, which has no "Open now", does not change its height.
            <div role="group" aria-label={t("filterStores")} className="-my-1 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 sm:flex-wrap">
              {chip("all", t("filterAll"), rows.length, by === "all" && !kind)}
              {/* Before the others, so that a phone shows both without scrolling. */}
              {kinds && STORE_KINDS.map(one => chip(one, ui(`kind_${one}`), rows.filter(row => row.kind === one && matches(row, by)).length, kind === one))}
              {known.length > 1 && !holiday && chip("open", ui("open"), now ? pool.filter(row => matches(row, "open")).length : null, by === "open", known.length)}
              {known.length > 1 && chip("sunday", t("filterSunday"), known.filter(opensSunday).length, by === "sunday")}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-1 sm:flex-nowrap sm:justify-between sm:gap-5">
            {/* Order and answer share one line, so pressing a filter does not push the list down. */}
            <div className={cn("type-support grid min-w-0 text-muted-foreground *:[grid-area:1/1]", loud ? "pt-1 max-sm:order-last max-sm:w-full" : "max-sm:sr-only")}>
              {!loud && <p aria-hidden className="invisible">{order}</p>}
              <p role="status">
                {locating === "failed" ? t("locationOff", { city })
                  : noneOpen ? <><strong className="type-body block font-medium text-foreground">{t("filterNone")}</strong>{leftOut}</>
                  : by === "all" && !kind ? order
                  : <><span className={leftOut && "sr-only"}>{t("filterShown", { value: count(shown.size), count: count(rows.length) })}{leftOut && ". "}</span>{leftOut}</>}
                {locating === "asking" && <span className="sr-only">{gap}{t("locating")}</span>}
              </p>
            </div>
            <div className="contents sm:flex sm:shrink-0 sm:gap-5">
              <button type="button" aria-pressed={!!me} aria-disabled={locating === "asking"} onClick={locate} className={cn(buttonVariants({ variant: me ? "outline" : "brand" }), "aria-disabled:opacity-60 max-sm:h-auto max-sm:min-h-11 max-sm:max-w-full max-sm:grow max-sm:py-2 max-sm:whitespace-normal sm:hidden", me && "border-foreground")}>{locateLabel}</button>
              <button type="button" aria-pressed={!!me} aria-disabled={locating === "asking"} onClick={locate} className={cn(textButton, "max-sm:hidden [&_svg]:size-4")}>{locateLabel}</button>
              <button type="button" aria-expanded={mapShown} aria-controls="city-map" onClick={() => { setMapShown(!mapShown); save({ map: !mapShown }); }} className={cn(buttonVariants({ variant: "outline" }), "max-sm:grow sm:h-9 lg:hidden")}><MapIcon aria-hidden />{t(mapShown ? "hideMap" : "showMap")}</button>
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
      <div id="city-map" className={cn("max-lg:py-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-2 lg:row-start-1", several && "max-lg:order-first", several && !mapShown && "max-lg:hidden")}>
        <StreetMap stores={pins} label={t("mapLabel", { count: rows.length, city })} active={active} visible={visible} className="h-[min(26rem,60dvh)] lg:h-[min(34rem,calc(100dvh-10rem))]" />
        <Link href={search} className={cn(buttonVariants({ variant: "outline" }), "mt-3 w-full")}>{t("streetMap")}<ArrowRight aria-hidden className="rtl:rotate-180" /></Link>
      </div>
    </div>
  );
}
