"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { List as ListIcon, Map as MapIcon, SlidersHorizontal, X } from "lucide-react";
import { AddToOsm } from "@/components/add-to-osm";
import { COFFEE_URL } from "@/components/coffee-link";
import { FilterPanel } from "@/components/filter-panel";
import { REPO_URL } from "@/components/github-link";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LocationSearch } from "@/components/location-search";
import { MapBoundary } from "@/components/map/map-boundary";
import { Methodology } from "@/components/methodology";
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
import { formatCount, formatDistance } from "@/lib/format";
import { reverseLabel } from "@/lib/geocode-client";
import { localShopTest } from "@/lib/local-shops";
import type { InitialSearchQuery } from "@/lib/search-query";
import { readSearchView, writeSearchView, type SearchView } from "@/lib/search-view";
import { documentedDepartments } from "@/lib/store-evidence";
import { holidayHoursLikely, storeOpenNow } from "@/lib/store-status";
import { track } from "@/lib/track";
import type { LatLng, NearestHint, ScoredStore } from "@/lib/types";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { useStores } from "@/lib/use-stores";
import { cn } from "@/lib/utils";

const MapPlaceholder = () => <div className="h-full w-full bg-muted motion-safe:animate-pulse" />;
const StoreMap = dynamic(() => import("@/components/map/store-map"), { ssr: false, loading: MapPlaceholder });
const ResultsMap = dynamic(() => import("@/components/results-map").then(module => module.ResultsMap), { ssr: false, loading: MapPlaceholder });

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

/** A phone on its side has little height, so the filters and the count share one line there. */
const LANDSCAPE = "max-lg:[@media(max-height:500px)]:flex max-lg:[@media(max-height:500px)]:flex-wrap max-lg:[@media(max-height:500px)]:items-center max-lg:[@media(max-height:500px)]:gap-x-4 max-lg:[@media(max-height:500px)]:py-0 max-lg:[@media(max-height:500px)]:[&>.search-result-summary]:flex-1 max-lg:[@media(max-height:500px)]:[&>.search-result-summary]:py-0! max-lg:[@media(max-height:500px)]:[&>.search-result-summary]:items-center! max-lg:[@media(max-height:500px)]:[&_h1]:py-0";

interface Props {
  initialStores?: ScoredStore[];
  initialQuery?: InitialSearchQuery | null;
  initialNearest?: NearestHint | null;
  /** Places to start from while there is no location. */
  cities?: { name: string; href: string }[];
}

export default function SearchPage({ initialStores = [], initialQuery = null, initialNearest = null, cities = [] }: Props) {
  const t = useTranslations("ui");
  const d = useTranslations("directory");
  const l = useTranslations("listing");
  const locale = useLocale();
  const [center, setCenter] = useState<LatLng | null>(initialQuery?.center ?? null);
  const [locating, setLocating] = useState(!initialQuery);
  const [filters, setFilters] = useState<Filters>(initialQuery?.filters ?? DEFAULT_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(initialQuery?.selectedId ?? null);
  const [areaLabel, setAreaLabel] = useState<string | null>(initialQuery?.label ?? null);
  const [arriving, setArriving] = useState(false);
  const [hoursNote, setHoursNote] = useState(false);
  const { stores, loading, error, nearest, search } = useStores({ stores: initialStores, query: initialQuery, nearest: initialNearest });
  const isDesktop = useIsDesktop();
  const now = useCurrentMinute();

  const isLocal = useMemo(() => {
    const local = localShopTest(stores);
    return (store: ScoredStore) => store.operatorType === "independent" && local(store);
  }, [stores]);
  const visible = useMemo(() => applyFilters(stores, filters, { now: now ?? undefined, isLocal }), [stores, filters, now, isLocal]);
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
        brandIds: parseStoreFilterIds(p.get("brands")), departments: parseDepartments(p.get("departments")),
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
  const list = useRef<HTMLDivElement>(null);
  const top = useRef<number | null>(null);
  const current = useRef<SearchView>({ open: openIds, top: 0, view });
  useEffect(() => { current.current = { open: openIds, top: top.current ?? saved?.top ?? 0, view }; });
  const remember = useCallback((url?: string) => writeSearchView({ ...current.current, top: top.current ?? current.current.top }, url), []);
  useEffect(() => { if (openState || viewState) remember(); }, [openState, viewState, remember]);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(scrollTimer.current), []);
  const onScroll = () => {
    if (!list.current?.clientHeight) return;
    top.current = list.current.scrollTop;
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

  // Bring the chosen row into view when the choice was made somewhere else: on the map, in a
  // shared link, or before a store page was opened. A click in the list never moves it.
  const reveal = useRef<"restore" | "instant" | "smooth" | null>("restore");
  const ready = visible.length > 0 && !loading;
  useLayoutEffect(() => {
    const box = list.current;
    if (!reveal.current || !ready || !box?.clientHeight) return;
    // While the server's rows take over, what the entry remembers is not in the list yet.
    if (reveal.current === "restore" && !saved && readSearchView()) return;
    if (reveal.current === "restore" && saved) box.scrollTop = saved.top;
    else if (selected) {
      const row = [...box.querySelectorAll<HTMLElement>("[data-store-card]")].find(card => card.dataset.storeId === selected);
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      row?.scrollIntoView({ block: "nearest", behavior: calm || reveal.current !== "smooth" ? "instant" : "smooth" });
    }
    reveal.current = null;
  }, [ready, saved, selected, view]);

  // Searches that let the visitor down. The place itself is never sent.
  const outcome = !center || loading ? null : error ? "Search failed" : stores.length === 0 && nearest ? "No results" : null;
  const sentOutcome = useRef<string | null>(null);
  useEffect(() => {
    if (outcome && outcome !== sentOutcome.current) track(outcome);
    sentOutcome.current = outcome;
  }, [outcome]);

  const select = (id: string | null, from: "list" | "map") => {
    if (id && id !== selected) track("Select store", { method: from });
    if (from === "map") reveal.current = "smooth";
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
    setArriving(true);
    setCenter(place);
    setAreaLabel(null);
    setSelectedId(null);
    setOpenState([]);
    top.current = 0;
    if (list.current) list.current.scrollTop = 0;
  };

  // One event per visit: sliders change many times, and the values are not needed.
  const filterTracked = useRef(false);
  const changeFilters = (next: Filters) => {
    if (!filterTracked.current) { filterTracked.current = true; track("Filter"); }
    setArriving(true);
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
  const hasDepartments = stores.some(store => documentedDepartments(store).length > 0);

  const filterLabel = <><SlidersHorizontal aria-hidden />{t("filters")}{active.length > 0 && <span className="tabular"> ({formatCount(active.length, locale)})</span>}</>;
  const panel = <FilterPanel filters={filters} onChange={changeFilters} departments={hasDepartments} />;
  const reset = <button type="button" className="press relative min-h-9 rounded-lg px-1 after:absolute after:-inset-y-1 after:inset-x-0 text-sm font-medium underline underline-offset-4" onClick={resetAll}>{t("resetFilters")}</button>;
  const show = t("showResults", { count: visible.length });

  const controls = (
    <div className={cn("site-gutter border-b pt-2.5 pb-1 lg:border-e lg:pt-3", LANDSCAPE)}>
      <div className="flex flex-wrap items-center gap-2">
        <Popover>
          <PopoverTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "max-lg:hidden")}>{filterLabel}</PopoverTrigger>
          <PopoverContent id="desktop-filters" align="start" className="max-h-(--available-height) w-[26rem] gap-0 p-0">
            <PopoverTitle className="sr-only">{t("filters")}</PopoverTitle>
            <div className="scroll-thin min-h-0 overflow-y-auto overscroll-contain p-5">{panel}</div>
            {active.length > 0 && <div className="border-t px-4 py-2.5">{reset}</div>}
          </PopoverContent>
        </Popover>
        <Sheet>
          <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "sm" }), "lg:hidden")}>{filterLabel}</SheetTrigger>
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 overflow-hidden rounded-t-2xl">
            <SheetHeader className="shrink-0 border-b py-[1.375rem] pe-16"><SheetTitle>{t("filters")}</SheetTitle></SheetHeader>
            <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-5">{panel}</div>
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {active.length > 0 && reset}
              <SheetClose className={cn(buttonVariants({ size: "lg" }), "ms-auto flex-1")}>{show}</SheetClose>
            </div>
          </SheetContent>
        </Sheet>
        <Toggle pressed={filters.openNowOnly} off={!!openProblem && !filters.openNowOnly} describedBy={openProblem ? "open-now-note" : undefined}
          onClick={() => openProblem && !filters.openNowOnly ? setHoursNote(true) : changeFilters({ ...filters, openNowOnly: !filters.openNowOnly })}>{t("open")}</Toggle>
        {hasLocal && <Toggle pressed={localOnly} onClick={() => changeFilters({ ...filters, brandIds: localOnly ? [] : ["independent"] })}>{t("localShops")}</Toggle>}
      </div>
      {openProblem && <p id="open-now-note" role="status" className={cn("mt-1.5 text-sm leading-snug text-muted-foreground", !hoursNote && "sr-only")}>{openProblem}</p>}
      {active.length > 0 && <div className="mt-1.5 flex flex-wrap items-center gap-x-2">
        <ul className="contents">
          {active.map(({ name, without }) => <li key={name}>
            <button type="button" aria-label={t("removeFilter", { name })} onClick={() => changeFilters({ ...filters, ...without })} className="press group/chip relative inline-flex min-h-9 items-center text-sm after:absolute after:-inset-y-1 after:inset-x-0">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2.5 py-1 group-hover/chip:bg-track">{name}<X aria-hidden className="size-3.5 text-muted-foreground" /></span>
            </button>
          </li>)}
        </ul>
        {/* An empty list has this button in its middle already. */}
        {visible.length > 0 && reset}
      </div>}
      <div className="search-result-summary flex flex-wrap items-center gap-x-3">
        <div role="status" aria-live="polite" className="min-w-0 flex-1 basis-32">
          <h1 className="py-1.5 text-[0.9375rem] leading-snug font-medium text-pretty">{loading ? t("searchNearby") : error ? t("loadError") : areaLabel ? t("resultsNear", { count: visible.length, place: areaLabel }) : t("results", { count: visible.length })}</h1>
        </div>
        <div className="-me-3 ms-auto flex shrink-0 items-center">
          <Select value={filters.sort} onValueChange={value => changeFilters({ ...filters, sort: value as SortKey })}>
            <SelectTrigger aria-label={t("sort")} className="border-transparent bg-transparent px-2 text-muted-foreground"><SelectValue>{value => t(value as SortKey)}</SelectValue></SelectTrigger>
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
        stores={visible} loading={loading} error={error} arriving={arriving}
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
        <AddToOsm lat={center.lat} lon={center.lon} />
        <Link href="/privacy" className={linkClass}>{d("privacy")}</Link>
        <Link href="/terms" className={linkClass}>{d("terms")}</Link>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>{t("github")}</a>
        <a href={COFFEE_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>{t("coffee")}</a>
      </div>}
    </>
  );

  return (
    <div className="flex h-dvh flex-col" onClickCapture={() => remember()}>
      <header className="search-header relative z-30 shrink-0 border-b bg-background lg:flex lg:items-center lg:gap-6 lg:px-5 lg:pt-2! lg:pb-2">
        <div className="search-header-row site-gutter flex items-center justify-between gap-2 py-1.5 lg:contents">
          <Wordmark />
          <div className="search-utilities -me-2 flex items-center lg:order-last lg:ms-auto lg:me-0">
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        {center && <div className="search-mobile-location site-gutter pb-2.5 lg:max-w-xl lg:flex-1 lg:p-0"><LocationSearch onLocate={relocate} bias={center} /></div>}
      </header>

      {!center ? <Start locating={locating} cities={cities} onLocate={relocate} /> : (
        <main id="main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none lg:grid lg:grid-cols-[clamp(26rem,36vw,34rem)_1fr] lg:grid-rows-[auto_minmax(0,1fr)]">
          {controls}
          <div id="search-list" role={isDesktop ? undefined : "tabpanel"} aria-label={isDesktop ? undefined : t("list")} ref={list} onScroll={onScroll}
            className={cn("search-list-panel scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-[env(safe-area-inset-left)]! lg:border-e", view === "map" && "max-lg:hidden")}>
            {results}
          </div>
          <div id="search-map" role={isDesktop ? undefined : "tabpanel"} aria-label={isDesktop ? undefined : t("map")}
            className={cn("relative min-h-0 flex-1 bg-muted lg:col-start-2 lg:row-span-2 lg:row-start-1", view === "list" && "max-lg:hidden")}>
            {(isDesktop || view === "map") && <MapBoundary><StoreMap
              center={center} radiusMiles={filters.radiusMiles} stores={visible} selectedId={selected}
              onSelect={id => select(id, "map")}
              onSearchArea={place => { track("Search", { method: "map area" }); relocate(place); }}
              fallback={<ResultsMap center={center} place={areaLabel} stores={visible} selectedId={selected} onSelect={id => select(id, "map")} />}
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

/** Before there is a place to search: one question, and some places to begin. */
function Start({ locating, cities, onLocate }: { locating: boolean; cities: { name: string; href: string }[]; onLocate: (place: LatLng) => void }) {
  const t = useTranslations("ui");
  return (
    <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
      <div className="page-width page-body">
        <h1 className="type-page">{t("startTitle")}</h1>
        <p className="type-body mt-3 max-w-xl text-muted-foreground">{t("startBody")}</p>
        <LocationSearch onLocate={onLocate} className="mt-5 max-w-xl" />
        <p role="status" className="type-support mt-2.5 text-muted-foreground">{t(locating ? "startLocating" : "startNoLocation")}</p>
        <ul className="mt-8 grid grid-cols-2 gap-x-8 sm:mt-10 lg:grid-cols-4">
          {cities.map(({ name, href }) => <li key={href} className="border-t"><Link href={href} className="press flex min-h-12 items-center font-medium underline decoration-transparent underline-offset-4 hover:decoration-current"><bdi>{name}</bdi></Link></li>)}
        </ul>
      </div>
    </main>
  );
}
