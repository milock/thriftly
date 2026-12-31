"use client";

import { type CSSProperties, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import { useTheme } from "next-themes";
import { LocateFixed, Minus, Plus, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { haversineMiles } from "@/lib/distance";
import { hasGoogleMapsApiKey } from "@/lib/google-maps-loader";
import { localShopTest } from "@/lib/local-shops";
import { storeLabel } from "@/lib/store-link";
import type { LatLng, ScoredStore } from "@/lib/types";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";
import { DrawnGround } from "./drawn-ground";
import { drawnStage } from "./drawn-stage";
import { CenterMark, MapKey } from "./map-key";
import { LayerContext, Pinned, PinnedLayer } from "./pinned";
import { StoreMarker } from "./store-marker";
import { StorePanel } from "./store-panel";
import { useGoogleMap } from "./use-google-map";
import { centerOn, fitRadius, middleOf, moveInside, placeStores, shifted, toScreen, toWorld, type Box, type Camera, type Size, type Stage } from "./view";

interface Props {
  center: LatLng;
  radiusMiles: number;
  /** In the order of the list: the first is number 1. */
  stores: ScoredStore[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onSearchArea: (c: LatLng) => void;
}

/** Google's logo and terms run along the bottom edge. Nothing of ours goes below this line. */
const CREDIT = 32;
const GAP = 12;
/** The selected pin, measured from the place it points at. */
const PIN = { side: 22, above: 52, below: 8 } as const;
/** The controls stacked at the bottom right, with the gap beside them. */
const CONTROLS = 152;
/** Below this width the search page shows the list or the map, not both. */
const ALONE = "(max-width: 1023.98px)";
/** A search clears the list for a moment. Only an empty map that stays empty needs words. */
const EMPTY_AFTER_MS = 1200;

export default function StoreMap(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <InteractiveMap key={attempt} {...props} retried={attempt > 0} onRetry={() => setAttempt(value => value + 1)} />;
}

function InteractiveMap({ center, radiusMiles, stores, selectedId, onSelect, onSearchArea, retried, onRetry }: Props & { retried: boolean; onRetry: () => void }) {
  const t = useTranslations("ui");
  const directory = useTranslations("directory");
  const locale = useLocale();
  const { resolvedTheme } = useTheme();
  const now = useCurrentMinute();
  const { lat, lon } = center;
  const searchKey = `${lat},${lon},${radiusMiles}`;

  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null), drawn = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), foot = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  /** The person moved the map, so a search here would find something else. */
  const byHand = useRef(false);
  const focusPanel = useRef(false);
  /** Nobody has moved this map yet, so it may still center itself. */
  const untouched = useRef(true);
  /** What holds the keyboard: a store's id, or "panel" or "ground". It has to survive the change of maps. */
  const held = useRef<string | null>(retried ? "ground" : null);
  const [layer] = useState(() => new PinnedLayer());
  const [size, setSize] = useState<Size | null>(null);
  /** Very large text on a small phone leaves no room for a note above the controls. */
  const [cramped, setCramped] = useState(false);
  /** Height of the controls at the bottom while no store is open. One row, until it is measured. */
  const [footHeight, setFootHeight] = useState(44);
  /** `framed` is where the map stood when it last came to a zoom or a search. Town names are set out for it. */
  const [view, setView] = useState<{ camera: Camera; framed: Camera; movedFrom: string | null } | null>(null);
  const reframe = useRef(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [lastSelectedId, setLastSelectedId] = useState(selectedId);
  /** Where the stores go on whichever map is showing, and the open store above them. */
  const [host, setHost] = useState<{ ground: HTMLElement; panel: HTMLElement } | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState<"idle" | "busy" | "failed">("idle");
  if (lastSelectedId !== selectedId) {
    setLastSelectedId(selectedId);
    if (picked !== selectedId) setPicked(null);
  }
  const docked = !!size && (size.width < 640 || size.height < 460);
  // On its side a phone has its corners covered and its middle free.
  const beside = docked && size.height < 460 && size.width >= 520;
  const tight = docked && size.width < 340;
  const covered = docked && !beside ? Math.round(Math.min(footHeight + 2 * GAP + (hasGoogleMapsApiKey ? CREDIT - GAP : 0), size.height * 0.45)) : 0;

  const settle = useCallback(() => {
    const camera = stage.current?.camera();
    if (!camera) return;
    const moved = byHand.current;
    byHand.current = false;
    if (moved) untouched.current = false;
    const again = reframe.current;
    reframe.current = false;
    setView(last => ({ camera, framed: !again && last?.framed.zoom === camera.zoom ? last.framed : camera, movedFrom: moved ? searchKey : last?.movedFrom ?? null }));
    // An answer about the location is old news once the map has moved on.
    setLocating(now => now === "failed" ? "idle" : now);
  }, [searchKey]);
  const { status, google } = useGoogleMap({
    canvas, locale, dark: resolvedTheme === "dark", search: { lat, lon, radiusMiles },
    start: () => stage.current?.camera() ?? (size && fitRadius(center, radiusMiles, size, covered)),
    on: {
      hand: () => { byHand.current = true; canvas.current?.setAttribute("data-moving", ""); },
      idle: () => { canvas.current?.removeAttribute("data-moving"); settle(); },
      tap: () => closePanel(false),
    },
  });
  const ready = !!google;

  // ---------------------------------------------------------------- what to show

  const zoom = view?.camera.zoom ?? 11;
  const points = useMemo(() => stores.map(store => toWorld(store.location, zoom)), [stores, zoom]);
  const placed = useMemo(() => placeStores(points), [points]);
  const local = useMemo(() => {
    const test = localShopTest(stores);
    return stores.map(store => store.operatorType === "independent" || (!store.brandId && store.operatorType !== "chain" && test(store)));
  }, [stores]);
  const selectedIndex = stores.findIndex(store => store.id === selectedId);
  const selected = selectedIndex < 0 ? undefined : stores[selectedIndex];
  const inView = (place: LatLng, camera = view?.camera, covered = 0) => {
    if (!size || !camera) return true;
    const [x, y] = toScreen(place, camera, size);
    return x >= 0 && y >= 0 && x <= size.width && y <= size.height - covered;
  };
  const noneInView = stores.length > 0 && !!view && !stores.some(store => inView(store.location));
  const middle = view && middleOf(view.camera, covered);
  const searchHere = middle && view.movedFrom === searchKey && haversineMiles(middle, center) > Math.max(0.4, radiusMiles * 0.25) ? middle : null;
  const [empty, setEmpty] = useState(false);
  const noStores = !stores.length;
  useEffect(() => {
    if (!noStores) return;
    const timer = setTimeout(() => setEmpty(true), EMPTY_AFTER_MS);
    return () => { clearTimeout(timer); setEmpty(false); };
  }, [noStores]);

  // Without a list beside it, as on a phone, the map itself has to say which store is selected.
  const alone = !!size && window.matchMedia(ALONE).matches;
  const panelOpen = !!selected && (picked === selected.id || (alone && dismissed !== selected.id));
  const bottom = ready ? CREDIT : GAP;

  // ---------------------------------------------------------------- the two maps

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (!width || !height) return;
      setCramped(height < 14 * parseFloat(getComputedStyle(document.documentElement).fontSize));
      setSize(last => last?.width === width && last.height === height ? last : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const measureFoot = useEffectEvent(() => {
    const element = foot.current;
    // An open store or key covers the map for a moment. The map does not make way for them.
    if (element && !panelOpen && !element.querySelector("details[open]")) setFootHeight(element.offsetHeight);
  });
  useLayoutEffect(() => {
    measureFoot();
    const observer = new ResizeObserver(measureFoot);
    if (foot.current) observer.observe(foot.current);
    return () => observer.disconnect();
  }, [docked, panelOpen]);

  const drawAll = useEffectEvent(() => {
    const camera = stage.current?.camera();
    if (!camera || !size || google) return;
    root.current?.style.setProperty("--map-stretch", String(2 ** (camera.zoom - zoom)));
    layer.project({ place: at => toScreen(at, camera, size), away: (at, label) => !inView(at, camera, label ? covered : 0) });
  });
  const landed = useEffectEvent((moved: boolean) => { byHand.current ||= moved; settle(); });
  const startCamera = useEffectEvent(() => size && fitRadius(center, radiusMiles, size, covered));
  const zoomed = useEffectEvent(() => settle());
  const hasSize = !!size;
  useLayoutEffect(() => {
    const element = drawn.current;
    if (ready || !element || !hasSize) return;
    const mine = drawnStage(element, startCamera()!, { move: drawAll, settle: landed });
    stage.current = mine;
    const ground = element.querySelector<HTMLElement>("[data-drawn-stores]")!;
    setHost({ ground, panel: ground });
    settle();
    return () => mine.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one stage for as long as our own map shows
  }, [ready, hasSize]);
  useLayoutEffect(() => drawAll(), [size, zoom, view]);

  useLayoutEffect(() => {
    if (!google) return;
    stage.current = google.stage;
    const { map, OverlayView } = google, overlay = new OverlayView(), node = document.createElement("div"), above = document.createElement("div");
    node.style.position = above.style.position = "absolute";
    overlay.onAdd = () => {
      overlay.getPanes()?.overlayMouseTarget.append(node, above);
      // Google stops these events where it is asked to. React listens on the element a portal
      // goes into, so that has to be the same element: one level lower, no button would work.
      OverlayView.preventMapHitsFrom(node);
      OverlayView.preventMapHitsAndGesturesFrom(above);
      setHost({ ground: node, panel: above });
    };
    overlay.draw = () => {
      const projection = overlay.getProjection();
      layer.project({
        place: ({ lat, lon }) => { const pixel = projection?.fromLatLngToDivPixel({ lat, lng: lon }); return pixel ? [pixel.x, pixel.y] : null; },
        away: ({ lat, lon }) => map.getBounds()?.contains({ lat, lng: lon }) === false,
      });
    };
    overlay.onRemove = () => { node.remove(); above.remove(); };
    overlay.setMap(map);
    const listeners = [map.addListener("idle", () => overlay.draw()), map.addListener("zoom_changed", zoomed)];
    zoomed();
    return () => { listeners.forEach(listener => listener.remove()); overlay.setMap(null); };
  }, [google, layer]);

  function fit(smooth: boolean) {
    if (!size) return;
    byHand.current = false;
    reframe.current = true;
    stage.current?.go(fitRadius(center, radiusMiles, size, covered), smooth);
  }
  // A new search or radius brings the whole circle back into view. So does a turned phone or
  // a taller note at the bottom, until the person has moved the map or opened a store.
  const refit = useEffectEvent((last: { searchKey: string; size: Size | null; covered: number }) => {
    if (last.searchKey !== searchKey) untouched.current = true;
    else if (panelOpen) untouched.current = false;
    else if (!untouched.current || (last.size === size && (ready || last.covered === covered))) return;
    if (untouched.current) fit(false);
  });
  const fitted = useRef({ searchKey, size, covered });
  useLayoutEffect(() => {
    const last = fitted.current;
    fitted.current = { searchKey, size, covered };
    refit(last);
  }, [searchKey, size, covered, panelOpen]);

  // Changing maps replaces every element on the ground, the one with the keyboard included.
  const keepFocus = useEffectEvent(() => {
    const id = held.current, now = document.activeElement;
    if (!id || (now && now !== document.body)) return;
    const target = id === "panel" ? panel.current
      : id === "ground" ? drawn.current ?? canvas.current?.querySelector<HTMLElement>('[tabindex="0"]')
      : root.current?.querySelector<HTMLElement>(`[data-map-marker="${CSS.escape(id)}"]`);
    (target ?? root.current)?.focus({ preventScroll: true });
  });
  useLayoutEffect(() => { if (host) keepFocus(); }, [host]);

  // ---------------------------------------------------------------- the selected store

  /** Puts the panel beside its pin, then moves the map only as far as it takes to show both. */
  const reveal = useEffectEvent(() => {
    const camera = stage.current?.camera(), element = panel.current;
    if (!camera || !size || !selected) return;
    const [x, y] = toScreen(selected.location, camera, size);
    const pin: Box = { left: x - PIN.side, top: y - PIN.above, right: x + PIN.side, bottom: y + PIN.below };
    const room: Box = { left: GAP, top: GAP, right: size.width - GAP, bottom: size.height - bottom };
    let box = pin;
    if (element && docked) {
      if (beside) Object.assign(room, { left: element.offsetWidth + 2 * GAP, right: room.right - CONTROLS });
      else room.bottom -= element.offsetHeight + GAP;
      if (searchHere) room.top += 56;
    } else {
      // The search button, the zoom buttons and the key keep their corners.
      Object.assign(room, { top: 68, right: size.width - 68, bottom: size.height - bottom - 56 });
      if (element) {
        const width = element.offsetWidth, height = element.offsetHeight, above = pin.top - 6 - height, over = above >= room.top || room.bottom - pin.bottom < height + 6;
        const left = Math.max(room.left, Math.min(room.right - width, x - width / 2)), top = over ? above : pin.bottom + 6;
        element.style.left = `${Math.round(left - x)}px`;
        element.style.top = `${Math.round(top - y)}px`;
        box = { left: Math.min(left, pin.left), top: Math.min(top, pin.top), right: Math.max(left + width, pin.right), bottom: Math.max(top + height, pin.bottom) };
      }
    }
    const [dx, dy] = moveInside(box, room);
    if (!dx && !dy) return;
    untouched.current = false;
    // Out of sight altogether: bring it to the middle, not to the edge.
    const far = !element && !inView(selected.location, camera);
    stage.current?.go(far ? shifted(camera, (room.left + room.right) / 2 - x, (room.top + room.bottom) / 2 - y) : shifted(camera, dx, dy), true);
  });
  const selectedKey = selected?.id;
  const shown = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!host || !selectedKey) return;
    // Closing the panel leaves the map where it is.
    if (panelOpen || shown.current !== selectedKey) reveal();
    shown.current = selectedKey;
    if (panelOpen && focusPanel.current) panel.current?.focus({ preventScroll: true });
    focusPanel.current = false;
  }, [host, selectedKey, panelOpen, docked, beside, size]);

  function pick(id: string) {
    byHand.current = false;
    // Already open: nothing will change on screen, so the keyboard moves there at once.
    if (panelOpen && id === selectedId) panel.current?.focus({ preventScroll: true });
    else focusPanel.current = true;
    setDismissed(null);
    setPicked(id);
    onSelect(id);
  }
  function closePanel(returnFocus: boolean) {
    setPicked(null);
    setDismissed(selectedId);
    setLocating(now => now === "failed" ? "idle" : now);
    if (returnFocus && selectedId) root.current?.querySelector<HTMLElement>(`[data-map-marker="${CSS.escape(selectedId)}"]`)?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- controls

  function zoomBy(step: number) {
    const camera = stage.current?.camera();
    if (camera) stage.current?.go({ ...camera, zoom: Math.round(camera.zoom) + step }, true);
  }
  function locate() {
    if (locating === "busy") return;
    if (!navigator.geolocation) return setLocating("failed");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const place = { lat: coords.latitude, lon: coords.longitude };
      setLocating("idle");
      setMe(place);
      const camera = stage.current?.camera();
      if (!camera) return;
      byHand.current = true;
      stage.current?.go(centerOn(place, camera.zoom, covered), true);
    }, () => setLocating("failed"), { enableHighAccuracy: true, timeout: 8000 });
  }

  const direction = locale === "ar" ? "rtl" : "ltr";
  const panelFor = (className: string) => panelOpen && (
    <StorePanel
      ref={panel}
      store={selected}
      number={selectedIndex + 1}
      local={local[selectedIndex]}
      low={beside || (docked && !!size && size.height < 400)}
      shared={stores.some(store => store.id !== selected.id && storeLabel(store) === storeLabel(selected))}
      onClose={() => closePanel(true)}
      wide={beside}
      most={docked ? null : size}
      className={cn("pointer-events-auto transition-[opacity,translate] duration-base ease-out starting:translate-y-2 starting:opacity-0", className)}
    />
  );
  // Google sets its own type inside the map.
  const ourType = { className: "text-base leading-normal", style: { fontFamily: locale === "ar" ? '"Noto Sans Arabic", var(--font-geist-sans), sans-serif' : "var(--font-geist-sans), sans-serif" } };
  const onGround = (
    <div {...ourType}>
      <Pinned at={center}><CenterMark className="absolute size-[20px] -translate-1/2 shadow-[0_0_0_1.5px_var(--card)]" /></Pinned>
      {me && (
        <Pinned at={me}>
          <span aria-hidden data-my-location className="absolute size-7 -translate-1/2 rounded-full bg-foreground/15" />
          <span aria-hidden className="absolute size-3.5 -translate-1/2 rounded-full border-[2.5px] border-card bg-foreground" />
        </Pinned>
      )}
      {stores.map((store, i) => {
        const active = store.id === selectedId;
        return (
          <Pinned key={store.id} at={store.location} dx={active ? 0 : placed[i].dx} dy={active ? 0 : placed[i].dy} className={cn("focus-within:z-30", active ? "z-20" : !placed[i].numbered && "z-10")}>
            <StoreMarker store={store} number={i + 1} placed={placed[i]} local={local[i]} now={now} selected={active} expanded={active && panelOpen} onPick={() => pick(store.id)} />
          </Pinned>
        );
      })}
    </div>
  );
  const floatingPanel = !docked && selected && (
    <div {...ourType}><Pinned key={`panel-${selected.id}`} at={selected.location} className="z-40 visible!">{panelFor("absolute w-80")}</Pinned></div>
  );
  const noteBox = "surface pointer-events-auto max-w-full self-start rounded-lg px-3 text-[0.8125rem] leading-5";
  const note = (
    <>
      {empty && noStores && <p dir={direction} role="status" className={cn(noteBox, "py-2")}>{directory("mapEmpty")}</p>}
      {status === "unavailable" && (
        <div dir={direction} className={docked && cramped ? "sr-only" : cn(noteBox, "flex items-center gap-x-3")}>
          <p role="status" className="min-w-0 py-2 text-muted-foreground">{directory("mapDrawn")}{!docked && !noStores && ` ${directory("mapDrawnPlaces")}`}</p>
          {hasGoogleMapsApiKey && !(docked && cramped) && <button type="button" onClick={onRetry} className={cn(buttonVariants({ variant: "link" }), "-me-3 px-3 text-[0.8125rem]")}>{t("retry")}</button>}
        </div>
      )}
    </>
  );
  const key = <MapKey stores={stores} hasLocal={local.some(Boolean)} now={now} folded={docked} />;
  const control = "grid size-11 place-items-center hover:bg-accent focus-visible:-outline-offset-2";
  const floating = cn(buttonVariants({ variant: "ghost" }), "surface-raised pointer-events-auto h-auto min-h-11 max-w-full rounded-full px-4 py-2 whitespace-normal hover:bg-accent");

  return (
    <LayerContext value={layer}>
      <div
        ref={root}
        tabIndex={-1}
        aria-busy={status === "loading"}
        aria-label={t("map")}
        className="relative isolate h-full w-full overflow-hidden bg-muted outline-none [--surface:var(--card)]"
        data-google-map=""
        data-state={status}
        dir="ltr"
        role="region"
        onFocus={({ target }) => { held.current = target.closest("[data-store-panel]") ? "panel" : target.closest<HTMLElement>("[data-map-marker]")?.dataset.mapMarker ?? (target.closest("[data-drawn-map], [data-google-map-canvas]") ? "ground" : null); }}
        onBlur={() => { if (document.hasFocus()) held.current = null; }}
        onKeyDown={event => {
          // The score opens outside the map and answers Escape itself.
          if (event.key !== "Escape" || event.defaultPrevented || !panelOpen || !event.currentTarget.contains(event.target as Node)) return;
          event.stopPropagation();
          closePanel(true);
        }}
      >
        <div ref={canvas} className={cn("group/map absolute inset-0", !ready && "opacity-0")} data-google-map-canvas="" inert={!ready} />
        {!ready && (
          <div ref={drawn} tabIndex={0} role="group" aria-label={directory("mapKeys")} data-drawn-map className="absolute inset-0 cursor-grab touch-none -outline-offset-2 select-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-brand"
            onClick={event => { if (event.target instanceof Element && !event.target.closest("button, [data-map-still]")) closePanel(false); }}>
            <DrawnGround center={center} radiusMiles={radiusMiles} zoom={zoom} stores={stores} points={points} placed={placed} framed={view?.framed} size={size} covered={covered} />
            <div data-drawn-stores />
          </div>
        )}
        {host && createPortal(onGround, host.ground)}
        {host && createPortal(floatingPanel, host.panel)}

        {/* One column down and one row across, so no control can cover another or Google's credit. */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-col justify-between gap-3" style={{ bottom, "--panel-height": size ? `${size.height - bottom - PIN.above - PIN.below}px` : undefined } as CSSProperties}>
          <div className="flex min-h-0 flex-col items-center gap-2" dir={direction}>
            {searchHere && (
              <button type="button" className={floating} onClick={() => { setPicked(null); onSearchArea(searchHere); }}>
                <Search aria-hidden />{t("searchArea")}
              </button>
            )}
            {noneInView && (
              <button type="button" className={floating} onClick={() => { setView(last => last && { ...last, movedFrom: null }); fit(true); }}>
                {t("showResults", { count: stores.length })}
              </button>
            )}
            <p role="status" className={locating === "failed" ? "surface-raised pointer-events-auto px-4 py-2.5 text-center text-sm" : "sr-only"}>{locating === "failed" && t("locationError")}</p>
          </div>
          <div ref={foot} className="flex min-h-0 flex-col gap-2">
            {docked && !panelOpen && note}
            <div className={cn("flex min-h-0 items-end justify-between gap-x-3 gap-y-2", docked && "flex-wrap", beside && "flex-nowrap")}
              // The key wraps its words before it takes a row from the map, unless the text is very large.
              style={{ "--key-width": `max(11rem, calc(100% - ${tight ? 6.25 : 9.75}rem))` } as CSSProperties}>
              {docked && beside && panelFor("max-h-full w-104 min-w-0")}
              {docked ? !panelOpen && key : <div className="flex flex-col gap-2">{note}{key}</div>}
              {/* A docked panel needs the height, and fingers can still pan and pinch. */}
              {(!docked || beside || !panelOpen) && <div className={cn("pointer-events-auto ms-auto flex shrink-0 gap-2", !docked && "flex-col")}>
                {/* The narrowest phones have room for one of the two, and the search field has its own location button. */}
                {!tight && <button type="button" aria-label={directory("mapMe")} aria-busy={locating === "busy"} onClick={locate} className={cn("surface-raised", control)}>
                  <LocateFixed aria-hidden className={cn("size-4.5 transition-opacity duration-base", locating === "busy" && "opacity-40")} />
                </button>}
                <div className={cn("surface-raised flex overflow-hidden", !docked && "flex-col")}>
                  <button type="button" aria-label={t("zoomIn")} onClick={() => zoomBy(1)} className={cn(control, "border-border", docked ? "order-2 border-l" : "border-b")}><Plus aria-hidden className="size-4.5" /></button>
                  <button type="button" aria-label={t("zoomOut")} onClick={() => zoomBy(-1)} className={control}><Minus aria-hidden className="size-4.5" /></button>
                </div>
              </div>}
            </div>
            {docked && !beside && panelFor("max-h-(--panel-height) w-full")}
          </div>
        </div>
      </div>
    </LayerContext>
  );
}
