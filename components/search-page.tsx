"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode, type UIEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownWideNarrow, List as ListIcon, Map as MapIcon, SlidersHorizontal, X } from "lucide-react";
import { COFFEE_URL } from "@/components/coffee-link";
import { FilterPanel } from "@/components/filter-panel";
import { REPO_URL } from "@/components/github-link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LocationSearch } from "@/components/location-search";
import { MapBoundary } from "@/components/map/map-boundary";
import { Methodology } from "@/components/methodology";
import { StartMap } from "@/components/start-map";
import { StoreList } from "@/components/store-list";
import { resolveSelectedStoreId } from "@/components/store-selection";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Wordmark } from "@/components/wordmark";
import { Link } from "@/i18n/navigation";
import { getBrand, parseStoreFilterIds } from "@/lib/brands";
import { applyFilters, DEFAULT_FILTERS, parseDepartments, SORT_LABELS, type Filters, type SortKey } from "@/lib/filters";
import { formatCount, formatDistance, formatWholeMiles } from "@/lib/format";
import { reverseLabel } from "@/lib/geocode-client";
import type { InitialSearchQuery } from "@/lib/search-query";
import { readSearchView, writeSearchView, type SearchView } from "@/lib/search-view";
import { documentedDepartments } from "@/lib/store-evidence";
import { parseKind, STORE_KINDS, storeKind } from "@/lib/store-kind";
import { holidayHoursLikely, storeOpenNow } from "@/lib/store-status";
import { track } from "@/lib/track";
import type { LatLng, NearestHint, ScoredStore } from "@/lib/types";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { useStores } from "@/lib/use-stores";
import { cn } from "@/lib/utils";

const MapPlaceholder = () => <div className="h-full w-full bg-muted motion-safe:animate-pulse" />;
const StoreMap = dynamic(() => import("@/components/map/store-map"), { ssr: false, loading: MapPlaceholder });

const DESKTOP = "(min-width: 1024px)";
function watchDesktop(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
/** Only decides what to mount and what a click does. The layout itself is CSS, so it never jumps. */
const useIsDesktop = () => useSyncExternalStore(watchDesktop, () => window.matchMedia(DESKTOP).matches, () => false);

const never = () => () => {};
/** What the history entry remembers of this list, read once, when the page comes to life. */
function useSavedView(): SearchView | null {
  const [read] = useState(() => {
    let saved: SearchView | null | undefined;
    return () => saved === undefined ? (saved = readSearchView()) : saved;
  });
  return useSyncExternalStore(never, read, () => null);
}

/** A filter that is on or off, in view beside the Filters button. */
function Toggle({ pressed, onClick, off, describedBy, children }: { pressed: boolean; onClick: () => void; off?: boolean; describedBy?: string; children: ReactNode }) {
  return <Button variant="outline" size="sm" aria-pressed={pressed} aria-disabled={off || undefined} aria-describedby={describedBy} onClick={onClick} className="aria-disabled:text-muted-foreground aria-pressed:border-foreground aria-pressed:bg-accent aria-pressed:inset-ring aria-pressed:inset-ring-foreground">{children}</Button>;
}

/** What had the focus inside this page last. Outside the component, because a link to a city replaces the whole page. */
let lastFocused: Element | null = null;

const isLocal = (store: ScoredStore) => !!store.local;

interface Props {
  initialStores?: ScoredStore[];
  initialTotal?: number;
  initialQuery?: InitialSearchQuery | null;
  initialNearest?: NearestHint | null;
  /** Places to start from while there is no location. */
  cities?: { name: string; href: string }[];
}

export default function SearchPage({ initialStores = [], initialTotal, initialQuery = null, initialNearest = null, cities = [] }: Props) {
  const t = useTranslations("ui");
  const d = useTranslations("directory");
  const l = useTranslations("listing");
  const thrift = useTranslations("thrift");
  const locale = useLocale();
  const [center, setCenter] = useState<LatLng | null>(initialQuery?.center ?? null);
  const [locating, setLocating] = useState(!initialQuery);
  const [filters, setFilters] = useState<Filters>(initialQuery?.filters ?? DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(initialQuery?.selectedId ?? null);
  const [areaLabel, setAreaLabel] = useState<string | null>(initialQuery?.label ?? null);
  const [hoursNote, setHoursNote] = useState(false);
  const { stores, total, loading, error, nearest, search } = useStores({ stores: initialStores, total: initialTotal, query: initialQuery, nearest: initialNearest });
  const isDesktop = useIsDesktop();
  const now = useCurrentMinute();

  const visible = useMemo(() => applyFilters(stores, filters, { now: now ?? undefined }), [stores, filters, now]);
  const selected = resolveSelectedStoreId(visible, selectedId);

  // On first load without a shared place: read the address once more, because a client
  // navigation may not have reached the server, then ask where the visitor is.
  const settled = useRef(!!initialQuery);
  useEffect(() => {
    if (initialQuery) return;
    const initialSearch = window.location.search;
    const timer = setTimeout(() => {
      const p = new URLSearchParams(initialSearch);
      const minScore = Number(p.get("minScore") ?? 0), radius = parseFloat(p.get("radius") ?? ""), sort = p.get("sort");
      setFilters({
        radiusMiles: Number.isFinite(radius) ? Math.min(100, Math.max(0.5, radius)) : DEFAULT_FILTERS.radiusMiles,
        brandIds: parseStoreFilterIds(p.get("brands")), departments: parseDepartments(p.get("departments")), kind: parseKind(p.get("kind")),
        minScore: Number.isFinite(minScore) ? Math.max(0, Math.min(100, minScore)) : 0, openNowOnly: p.get("open") === "1",
        sort: sort === "distance" || sort === "best-nearby" ? sort : "score",
      });
      const lat = parseFloat(p.get("lat") ?? ""), lon = parseFloat(p.get("lon") ?? "");
      if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
        settled.current = true;
        setAreaLabel(p.get("label"));
        setSelectedId(p.get("sel"));
        setCenter({ lat, lon });
        return;
      }
      if (!navigator.geolocation) { setLocating(false); return; }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => { if (!settled.current) { settled.current = true; setCenter({ lat: coords.latitude, lon: coords.longitude }); } },
        () => setLocating(false),
        { enableHighAccuracy: true, timeout: 8000 },
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [initialQuery]);

  useEffect(() => {
    if (center) search(center, filters.radiusMiles, filters.brandIds);
  }, [center, filters.radiusMiles, filters.brandIds, search]);

  // The part of the view that Back restores but a shared link does not carry.
  const saved = useSavedView();
  const [openState, setOpenState] = useState<string[] | null>(null);
  const [viewState, setViewState] = useState<SearchView["view"] | null>(null);
  const openIds = openState ?? saved?.open ?? [];
  const view = viewState ?? saved?.view ?? "list";
  const page = useRef<HTMLDivElement>(null), side = useRef<HTMLDivElement>(null), list = useRef<HTMLDivElement>(null), heading = useRef<HTMLHeadingElement>(null);
  /** On a phone the filters scroll away with the list, so the box around both of them scrolls. */
  const scroller = useCallback(() => window.matchMedia(DESKTOP).matches ? list.current : side.current, []);
  const top = useRef<number | null>(null);
  const current = useRef<SearchView>({ open: openIds, top: 0, view });
  useEffect(() => { current.current = { open: openIds, top: top.current ?? saved?.top ?? 0, view }; });
  const remember = useCallback((url?: string) => writeSearchView({ ...current.current, top: top.current ?? current.current.top }, url), []);
  useEffect(() => { if (openState || viewState) remember(); }, [openState, viewState, remember]);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(scrollTimer.current), []);
  const onScroll = ({ currentTarget: box }: UIEvent<HTMLElement>) => {
    if (box !== scroller() || !list.current?.clientHeight) return;
    top.current = box.scrollTop;
    box.toggleAttribute("data-scrolled", box.scrollTop > 8);
    clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(remember, 200);
  };

  // Mirror the current view into the address, so that the page can be shared and Back finds it.
  useEffect(() => {
    if (!center) return;
    const p = new URLSearchParams();
    p.set("lat", center.lat.toFixed(5));
    p.set("lon", center.lon.toFixed(5));
    p.set("radius", String(filters.radiusMiles));
    if (filters.departments.length) p.set("departments", filters.departments.join(","));
    if (filters.brandIds.length) p.set("brands", filters.brandIds.join(","));
    if (filters.kind) p.set("kind", filters.kind);
    if (filters.minScore) p.set("minScore", String(filters.minScore));
    if (filters.openNowOnly) p.set("open", "1");
    if (filters.sort !== "score") p.set("sort", filters.sort);
    if (areaLabel) p.set("label", areaLabel);
    if (selected) p.set("sel", selected);
    remember(`${window.location.pathname}?${p.toString()}${window.location.hash}`);
  }, [center, filters, areaLabel, selected, remember]);

  // Name the area with the nearest city: "28 stores near San Diego, CA".
  useEffect(() => {
    if (!center) return;
    let active = true;
    reverseLabel(center.lat, center.lon).then(label => { if (active && label) setAreaLabel(label); });
    return () => { active = false; };
  }, [center]);

  // Results fade in once for each search. After that the list is being read, so sorting, filtering, changing tabs and coming back leave it still.
  const ready = visible.length > 0 && !loading;
  const [shown, setShown] = useState<boolean | null>(null);
  if (loading && shown !== false) setShown(false);
  useEffect(() => {
    if (!ready || shown) return;
    const timer = setTimeout(() => setShown(true), 700);
    return () => clearTimeout(timer);
  }, [ready, shown]);

  const showRow = useCallback((id: string, behavior: ScrollBehavior) => {
    const row = [...list.current?.querySelectorAll<HTMLElement>("[data-store-card]") ?? []].find(card => card.dataset.storeId === id);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row?.scrollIntoView({ block: "nearest", behavior: calm ? "instant" : behavior });
  }, []);
  // The map took the list's place on a phone. Now the list is back where it was.
  useLayoutEffect(() => {
    const box = scroller();
    if (view === "list" && box && top.current !== null) box.scrollTop = top.current;
  }, [view, scroller]);
  // Bring the chosen row into view when the choice was made somewhere else: on the map, in a
  // shared link, or before a store page was opened. A click in the list never moves it.
  const reveal = useRef<"restore" | "instant" | "smooth" | null>("restore");
  useLayoutEffect(() => {
    const box = scroller();
    if (!reveal.current || !ready || !box || !list.current?.clientHeight) return;
    // While the server's rows take over, what the entry remembers is not in the list yet.
    if (reveal.current === "restore" && !saved && readSearchView()) return;
    if (reveal.current === "restore" && saved) box.scrollTop = saved.top;
    else if (selected) showRow(selected, reveal.current === "smooth" ? "smooth" : "instant");
    reveal.current = null;
  }, [ready, saved, selected, view, scroller, showRow]);

  // Some controls remove themselves: a filter's chip, "Try again", a city to start from.
  // The keyboard goes on from the results, not from the top of the page.
  useEffect(() => {
    const remembered = ({ target }: FocusEvent) => { lastFocused = target instanceof Element && page.current?.contains(target) ? target : null; };
    document.addEventListener("focusin", remembered);
    return () => document.removeEventListener("focusin", remembered);
  }, []);
  useEffect(() => {
    if (!lastFocused || lastFocused.isConnected || document.activeElement !== document.body || !heading.current) return;
    heading.current.focus({ preventScroll: true });
  });

  // Searches that let the visitor down. The place itself is never sent.
  const outcome = !center || loading ? null : error ? "Search failed" : stores.length === 0 && nearest ? "No results" : null;
  const sentOutcome = useRef<string | null>(null);
  useEffect(() => {
    if (outcome && outcome !== sentOutcome.current) track(outcome);
    sentOutcome.current = outcome;
  }, [outcome]);

  const select = (id: string | null, from: "list" | "map") => {
    if (id && id !== selected) track("Select store", { method: from });
    if (from === "list") reveal.current = null;
    // On a phone the list is out of sight until its tab opens.
    else if (id !== selected || !list.current?.clientHeight) reveal.current = "smooth";
    else if (id) showRow(id, "smooth");
    setSelectedId(id);
  };
  const toggleOpen = (id: string) => {
    const opening = !openIds.includes(id);
    setOpenState(opening ? [...openIds, id] : openIds.filter(other => other !== id));
    if (opening) select(id, "list");
  };
  const relocate = (place: LatLng) => {
    settled.current = true;
    setLocating(false);
    setCenter(place);
    setAreaLabel(null);
    setSelectedId(null);
    setOpenState([]);
    top.current = 0;
    const box = scroller();
    if (box) box.scrollTop = 0;
  };

  // One event per visit: sliders change many times, and the values are not needed.
  const filterTracked = useRef(false);
  const changeFilters = (next: Filters) => {
    if (!filterTracked.current) { filterTracked.current = true; track("Filter"); }
    setFilters(next);
  };
  const localOnly = filters.brandIds.length === 1 && filters.brandIds[0] === "independent";
  const resetAll = () => changeFilters({ ...DEFAULT_FILTERS, sort: filters.sort });
  // Everything that is on and is not already shown as a pressed button.
  const active = [
    ...(filters.radiusMiles !== DEFAULT_FILTERS.radiusMiles ? [{ name: t("withinDistance", { distance: formatDistance(filters.radiusMiles, locale) }), without: { radiusMiles: DEFAULT_FILTERS.radiusMiles } }] : []),
    ...(filters.minScore ? [{ name: t("scoreAtLeast", { score: formatCount(filters.minScore, locale) }), without: { minScore: 0 } }] : []),
    ...(localOnly ? [] : filters.brandIds.map(id => ({ name: getBrand(id)?.name ?? d("independentStores"), without: { brandIds: filters.brandIds.filter(other => other !== id) } }))),
    ...filters.departments.map(id => ({ name: l(id), without: { departments: filters.departments.filter(other => other !== id) } })),
  ];

  // Why "Open now" cannot answer. Like everything about the clock, only the browser knows.
  const openProblem = !now || !stores.length || stores.some(store => storeOpenNow(store, now) !== null) ? null
    : t(stores.some(store => holidayHoursLikely(now, store.timezone)) ? "openHoliday" : "hoursUnavailable");
  const hasLocal = localOnly || stores.some(isLocal);
  // Two buttons that choose between nothing would be in the way.
  const hasKinds = !!filters.kind || stores.some(store => storeKind(store) === "antique");
  const hasDepartments = stores.some(store => documentedDepartments(store).length > 0);

  const filterLabel = <><SlidersHorizontal aria-hidden />{t("filters")}{active.length > 0 && <span className="tabular"> ({formatCount(active.length, locale)})</span>}</>;
  const panel = <FilterPanel filters={filters} onChange={changeFilters} departments={hasDepartments} />;
  const reset = (off?: boolean) => <button type="button" aria-disabled={off || undefined} className="press relative min-h-9 shrink-0 rounded-lg px-1 after:absolute after:-inset-y-1 after:inset-x-0 text-sm font-medium underline underline-offset-4 aria-disabled:text-muted-foreground aria-disabled:no-underline" onClick={resetAll}>{t("resetFilters")}</button>;
  const show = t("showResults", { count: visible.length });

  // On a phone these stay in reach while the list scrolls, unless the screen is too low for that.
  const filterBar = (
    <div className="border-b border-transparent bg-background lg:pt-1 max-lg:z-10 max-lg:group-data-scrolled/side:border-border max-lg:[@media(min-height:600px)]:sticky max-lg:[@media(min-height:600px)]:top-0">
      <div className="site-gutter flex items-center gap-2 py-1.5 max-lg:overflow-x-auto max-lg:[scrollbar-width:none] lg:flex-wrap max-lg:[@media(min-height:501px)]:pt-2.5 *:shrink-0">
        <Popover>
          <PopoverTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-lg:hidden")}>{filterLabel}</PopoverTrigger>
          <PopoverContent id="desktop-filters" align="start" className="max-h-(--available-height) w-[26rem] gap-0 p-0">
            <PopoverTitle className="sr-only">{t("filters")}</PopoverTitle>
            <div className="scroll-thin min-h-0 overflow-y-auto overscroll-contain p-5">{panel}</div>
            <div className="border-t px-4 py-2.5">{reset(!active.length)}</div>
          </PopoverContent>
        </Popover>
        <Sheet>
          <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "lg:hidden")}>{filterLabel}</SheetTrigger>
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 overflow-hidden rounded-t-2xl">
            <SheetHeader className="shrink-0 border-b py-[1.375rem] pe-16"><SheetTitle>{t("filters")}</SheetTitle></SheetHeader>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-5">{panel}</div>
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {reset(!active.length)}
              <SheetClose className={cn(buttonVariants({ size: "lg" }), "ms-auto flex-1")}>{show}</SheetClose>
            </div>
          </SheetContent>
        </Sheet>
        <Toggle pressed={filters.openNowOnly} off={!!openProblem && !filters.openNowOnly} describedBy={openProblem ? "open-now-note" : undefined}
          onClick={() => openProblem && !filters.openNowOnly ? setHoursNote(true) : changeFilters({ ...filters, openNowOnly: !filters.openNowOnly })}>{t("open")}</Toggle>
        {hasLocal && <Toggle pressed={localOnly} onClick={() => changeFilters({ ...filters, brandIds: localOnly ? [] : ["independent"] })}>{t("localShops")}</Toggle>}
        {hasKinds && STORE_KINDS.map(kind => <Toggle key={kind} pressed={filters.kind === kind} onClick={() => changeFilters({ ...filters, kind: filters.kind === kind ? null : kind })}>{t(`kind_${kind}`)}</Toggle>)}
      </div>
    </div>
  );
  const onMap = view === "map";
  const summary = (
    <div className={cn("site-gutter pb-1 lg:border-b", onMap && "max-lg:[@media(max-height:500px)]:ms-auto max-lg:[@media(max-height:500px)]:shrink-0 max-lg:[@media(max-height:500px)]:pb-0")}>
      {openProblem && <p id="open-now-note" hidden>{openProblem}</p>}
      {/* The region is there before its words are, so that pressing the button is answered aloud too. */}
      <p role="status" className={cn("text-sm leading-snug text-muted-foreground not-empty:pb-1", onMap && "max-lg:[@media(max-height:500px)]:hidden")}>{hoursNote ? openProblem : null}</p>
      {active.length > 0 && <div className={cn("flex items-center gap-x-2 lg:flex-wrap", onMap && "max-lg:[@media(max-height:500px)]:hidden")}>
        <ul className="flex min-w-0 gap-x-2 overflow-x-auto [scrollbar-width:none] lg:contents">
          {active.map(({ name, without }) => <li key={name} className="shrink-0">
            <button type="button" aria-label={t("removeFilter", { name })} onClick={() => changeFilters({ ...filters, ...without })} className="press group/chip relative inline-flex min-h-9 items-center text-sm outline-offset-[-2px]! after:absolute after:-inset-y-1 after:inset-x-0">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2.5 py-1 whitespace-nowrap group-hover/chip:bg-track">{name}<X aria-hidden className="size-3.5 text-muted-foreground" /></span>
            </button>
          </li>)}
        </ul>
        {/* An empty list has this button in its middle already. */}
        {visible.length > 0 && reset()}
      </div>}
      <div className="flex min-h-11 flex-wrap items-center gap-x-3">
        <div className="min-w-0 flex-1 basis-32 py-1 leading-snug">
          <div role="status" aria-live="polite"><h1 ref={heading} tabIndex={-1} className="text-[0.9375rem] font-medium text-pretty outline-none">{loading ? t("searchNearby") : error ? t("loadError") : areaLabel ? t("resultsNear", { count: visible.length, place: areaLabel }) : t("results", { count: visible.length })}</h1></div>
          {/* Any other radius has a chip, which says it and takes it off again. */}
          {filters.radiusMiles === DEFAULT_FILTERS.radiusMiles && <p className={cn("text-[0.8125rem] text-muted-foreground", onMap && "max-lg:[@media(max-height:500px)]:hidden")}>{t("withinDistance", { distance: formatWholeMiles(filters.radiusMiles, locale) })}</p>}
          {!loading && total > stores.length && <p className={cn("text-[0.8125rem] text-muted-foreground", onMap && "max-lg:hidden")}>{thrift("closest", { shown: formatCount(stores.length, locale), total: formatCount(total, locale) })}</p>}
        </div>
        <div className="-me-3 ms-auto flex shrink-0 items-center">
          <Select value={filters.sort} onValueChange={value => changeFilters({ ...filters, sort: value as SortKey })}>
            <SelectTrigger aria-label={t("sort")} className={cn("border-transparent bg-transparent px-2 text-muted-foreground max-sm:gap-1.5 max-sm:px-1 max-sm:[&>svg:last-child]:hidden", onMap && "max-lg:hidden")}><ArrowDownWideNarrow aria-hidden className="size-4" /><SelectValue>{value => t(value as SortKey)}</SelectValue></SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false} className="w-auto">
              {(Object.keys(SORT_LABELS) as SortKey[]).map(key => <SelectItem key={key} value={key}>{t(key)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Methodology />
        </div>
      </div>
    </div>
  );

  const linkClass = "press inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline";
  const results = center && (
    <>
      <StoreList
        stores={visible} loading={loading} error={error} arriving={shown === false} fadeOpened={openState !== null}
        selectedId={selected} openIds={openIds} isLocal={isLocal}
        onPick={id => isDesktop ? select(id === selected ? null : id, "list") : toggleOpen(id)}
        onToggle={toggleOpen}
        nearest={stores.length === 0 ? nearest : null}
        onExpand={() => {
          if (!nearest) return;
          if (nearest.distanceMiles > 100) relocate(nearest.location);
          else changeFilters({ ...filters, radiusMiles: Math.ceil(nearest.distanceMiles) });
        }}
        onReset={() => changeFilters({ ...DEFAULT_FILTERS, radiusMiles: filters.radiusMiles, sort: filters.sort })}
        onRetry={() => search(center, filters.radiusMiles, filters.brandIds, true)}
        filteredOut={stores.length > 0}
        filterNote={filters.openNowOnly ? openProblem : null}
      />
      {!loading && <div className="flex flex-wrap gap-x-5 border-t px-4 py-3 text-[0.8125rem] text-muted-foreground sm:px-5">
        <Link href="/how-we-score" className={linkClass}>{t("howScoreStores")}</Link>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={linkClass}><bdi>© OpenStreetMap</bdi></a>
        <Link href="/privacy" className={linkClass}>{d("privacy")}</Link>
        <Link href="/terms" className={linkClass}>{d("terms")}</Link>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>{t("github")}</a>
        <a href={COFFEE_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>{t("coffee")}</a>
      </div>}
    </>
  );

  return (
    <div ref={page} className="flex h-dvh flex-col" onClickCapture={() => remember()}>
      <header className={cn("search-header relative z-30 shrink-0 border-b bg-background", center && "lg:flex lg:items-center lg:gap-6 lg:px-5 lg:pt-2! lg:pb-2")}>
        <div className={cn("search-header-row flex flex-wrap items-center justify-between gap-x-2 py-1.5", center ? "site-gutter lg:contents" : "page-width lg:py-2")}>
          <Wordmark />
          <div className="search-utilities -me-2 flex items-center lg:order-last lg:ms-auto lg:me-0">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        {center && <div className="search-mobile-location site-gutter pb-2.5 lg:max-w-xl lg:flex-1 lg:p-0"><LocationSearch onLocate={relocate} bias={center} /></div>}
      </header>

      {!center ? <Start locating={locating} cities={cities} onLocate={relocate} /> : (
        <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none lg:grid lg:grid-cols-[clamp(26rem,36vw,34rem)_1fr] lg:grid-rows-[minmax(0,1fr)]">
          <div ref={side} onScroll={onScroll} className={cn("group/side scroll-thin min-h-0 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:[@media(min-height:600px)]:scroll-pt-14 lg:flex lg:flex-col lg:border-e",
            onMap ? "max-lg:max-h-1/2 max-lg:shrink-0 max-lg:[@media(max-height:500px)]:flex max-lg:[@media(max-height:500px)]:items-center max-lg:[@media(max-height:500px)]:*:min-w-0" : "max-lg:flex-1")}>
            {filterBar}
            {summary}
            <div id="search-list" role={isDesktop ? undefined : "tabpanel"} aria-label={isDesktop ? undefined : t("list")} ref={list} onScroll={onScroll}
              className={cn("search-list-panel scroll-thin px-[env(safe-area-inset-left)]! max-lg:border-t lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain", onMap && "max-lg:hidden")}>
              {results}
            </div>
          </div>
          <div id="search-map" role={isDesktop ? undefined : "tabpanel"} aria-label={isDesktop ? undefined : t("map")}
            className={cn("relative min-h-0 flex-1 bg-muted max-lg:border-t", !onMap && "max-lg:hidden")}>
            {(isDesktop || onMap) && <MapBoundary><StoreMap
              center={center} radiusMiles={filters.radiusMiles} stores={visible} selectedId={selected}
              onSelect={id => select(id, "map")}
              onSearchArea={place => { track("Search", { method: "map area" }); relocate(place); }}
            /></MapBoundary>}
          </div>
          <Tabs value={view} onValueChange={value => { if (reveal.current) reveal.current = "instant"; setViewState(value as SearchView["view"]); }} data-mobile-toolbar className="site-gutter shrink-0 border-t bg-background pt-1.5 pb-[max(.375rem,env(safe-area-inset-bottom))] lg:hidden">
            <TabsList className="h-auto! w-full p-1">
              <TabsTrigger value="list" aria-controls="search-list" className="min-h-11 gap-2"><ListIcon aria-hidden />{t("list")}</TabsTrigger>
              <TabsTrigger value="map" aria-controls="search-map" className="min-h-11 gap-2"><MapIcon aria-hidden />{t("map")}</TabsTrigger>
            </TabsList>
          </Tabs>
        </main>
      )}
    </div>
  );
}

/** Before there is a place to search: one question, some places to begin, and where the stores are. */
function Start({ locating, cities, onLocate }: { locating: boolean; cities: { name: string; href: string }[]; onLocate: (place: LatLng) => void }) {
  const t = useTranslations("ui");
  return (
    <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
      <div className="page-width page-body grid gap-x-12 gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div>
          <h1 className="type-page">{t("startTitle")}</h1>
          <p className="type-body mt-3 max-w-xl text-muted-foreground">{t("startBody")}</p>
          <LocationSearch onLocate={onLocate} className="mt-5 max-w-xl" />
          <p role="status" className="type-support mt-2.5 text-muted-foreground">{t(locating ? "startLocating" : "startNoLocation")}</p>
          <ul className="mt-8 grid grid-cols-2 gap-x-8">
            {cities.map(({ name, href }) => <li key={href} className="border-t"><Link href={href} className="press flex min-h-12 items-center font-medium underline decoration-transparent underline-offset-4 hover:decoration-current"><bdi>{name}</bdi></Link></li>)}
          </ul>
        </div>
        <StartMap />
      </div>
    </main>
  );
}
