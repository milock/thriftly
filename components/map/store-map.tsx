"use client";

import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import { MapKey } from "./map-key";
import { LayerContext, Pinned, PinnedLayer } from "./pinned";
import { StoreMarker } from "./store-marker";
import { StorePanel } from "./store-panel";
import { useGoogleMap } from "./use-google-map";
import { fitRadius, moveInside, placeStores, shifted, toScreen, toWorld, type Box, type Camera, type Size, type Stage } from "./view";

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
const PANEL_WIDTH = 320;
/** The controls in a row, with the gap around them. */
const CONTROLS = { width: 152, height: 56 } as const;

export default function StoreMap(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return <InteractiveMap key={attempt} {...props} onRetry={() => setAttempt(value => value + 1)} />;
}

function InteractiveMap({ center, radiusMiles, stores, selectedId, onSelect, onSearchArea, onRetry }: Props & { onRetry: () => void }) {
  const t = useTranslations("ui");
  const directory = useTranslations("directory");
  const locale = useLocale();
  const { resolvedTheme } = useTheme();
  const now = useCurrentMinute();
  const { lat, lon } = center;
  const searchKey = `${lat},${lon},${radiusMiles}`;

  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null), drawn = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  /** The person moved the map, so a search here would find something else. */
  const byHand = useRef(false);
  const focusPanel = useRef(false);
  const [layer] = useState(() => new PinnedLayer());
  const [size, setSize] = useState<Size | null>(null);
  const [view, setView] = useState<{ camera: Camera; movedFrom: string | null } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [lastSelectedId, setLastSelectedId] = useState(selectedId);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [me, setMe] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState<"idle" | "busy" | "failed">("idle");
  if (lastSelectedId !== selectedId) {
    setLastSelectedId(selectedId);
    if (picked !== selectedId) setPicked(null);
  }

  const settle = useCallback(() => {
    const camera = stage.current?.camera();
    if (!camera) return;
    const moved = byHand.current;
    byHand.current = false;
    setView(last => ({ camera, movedFrom: moved ? searchKey : last?.movedFrom ?? null }));
  }, [searchKey]);
  const { status, google } = useGoogleMap({
    canvas, locale, dark: resolvedTheme === "dark", search: { lat, lon, radiusMiles },
    start: () => stage.current?.camera() ?? (size && fitRadius(center, radiusMiles, size)),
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
  const inView = (place: LatLng, camera = view?.camera) => {
    if (!size || !camera) return true;
    const [x, y] = toScreen(place, camera, size);
    return x >= 0 && y >= 0 && x <= size.width && y <= size.height;
  };
  const noneInView = stores.length > 0 && !!view && !stores.some(store => inView(store.location));
  const searchHere = view?.movedFrom === searchKey && haversineMiles(view.camera.center, center) > Math.max(0.4, radiusMiles * 0.25) ? view.camera.center : null;

  // Without a list beside it, as on a phone, the map itself has to say which store is selected.
  const alone = !!size && size.width >= window.innerWidth - 8;
  const panelOpen = !!selected && (picked === selected.id || (alone && dismissed !== selected.id));
  const docked = !!size && (size.width < 640 || size.height < 460);
  const beside = docked && !!size && size.height < 460 && size.width >= 520;
  const bottom = ready ? CREDIT : GAP;

  // ---------------------------------------------------------------- the two maps

  useLayoutEffect(() => {
    const element = root.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width && height) setSize(last => last?.width === width && last.height === height ? last : { width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const drawAll = useEffectEvent(() => {
    const camera = stage.current?.camera();
    if (!camera || !size || google) return;
    root.current?.style.setProperty("--map-stretch", String(2 ** (camera.zoom - zoom)));
    layer.project({ place: at => toScreen(at, camera, size), away: at => !inView(at, camera) });
  });
  const landed = useEffectEvent((moved: boolean) => { byHand.current ||= moved; settle(); });
  const startCamera = useEffectEvent(() => size && fitRadius(center, radiusMiles, size));
  const zoomed = useEffectEvent(() => settle());
  const hasSize = !!size;
  useLayoutEffect(() => {
    const element = drawn.current;
    if (ready || !element || !hasSize) return;
    const mine = drawnStage(element, startCamera()!, { move: drawAll, settle: landed });
    stage.current = mine;
    setHost(element.querySelector<HTMLElement>("[data-drawn-stores]"));
    settle();
    return () => mine.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one stage for as long as our own map shows
  }, [ready, hasSize]);
  useLayoutEffect(() => drawAll(), [size, zoom, view]);

  useLayoutEffect(() => {
    if (!google) return;
    stage.current = google.stage;
    const { map, OverlayView } = google, overlay = new OverlayView(), node = document.createElement("div");
    node.style.position = "absolute";
    overlay.onAdd = () => {
      overlay.getPanes()?.overlayMouseTarget.appendChild(node);
      OverlayView.preventMapHitsFrom(node);
      setHost(node);
    };
    overlay.draw = () => {
      const projection = overlay.getProjection();
      layer.project({
        place: ({ lat, lon }) => { const pixel = projection?.fromLatLngToDivPixel({ lat, lng: lon }); return pixel ? [pixel.x, pixel.y] : null; },
        away: ({ lat, lon }) => map.getBounds()?.contains({ lat, lng: lon }) === false,
      });
    };
    overlay.onRemove = () => node.remove();
    overlay.setMap(map);
    const listeners = [map.addListener("idle", () => overlay.draw()), map.addListener("zoom_changed", zoomed)];
    zoomed();
    return () => { listeners.forEach(listener => listener.remove()); overlay.setMap(null); };
  }, [google, layer]);

  // A new search or radius brings the whole circle back into view.
  const fit = useEffectEvent(() => {
    if (size) stage.current?.go(fitRadius(center, radiusMiles, size), false);
  });
  const fitted = useRef(searchKey);
  useEffect(() => {
    if (fitted.current === searchKey) return;
    fitted.current = searchKey;
    byHand.current = false;
    fit();
  }, [searchKey]);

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
      // The controls stand in a row above the panel, or beside it at the bottom right.
      if (beside) room.left = element.offsetWidth + 2 * GAP;
      else room.bottom -= element.offsetHeight + GAP;
      if (room.bottom - CONTROLS.height - room.top > PIN.above + PIN.below) room.bottom -= CONTROLS.height;
      else room.right -= CONTROLS.width;
      if (searchHere) room.top += 56;
    } else {
      // The search button, the zoom buttons and the key keep their corners.
      Object.assign(room, { top: 68, right: size.width - 68, bottom: size.height - bottom - 56 });
      if (element) {
        const height = element.offsetHeight, above = pin.top - 6 - height, over = above >= room.top || room.bottom - pin.bottom < height + 6;
        const left = Math.max(room.left, Math.min(room.right - PANEL_WIDTH, x - PANEL_WIDTH / 2)), top = over ? above : pin.bottom + 6;
        element.style.left = `${Math.round(left - x)}px`;
        element.style.top = `${Math.round(top - y)}px`;
        box = { left: Math.min(left, pin.left), top: Math.min(top, pin.top), right: Math.max(left + PANEL_WIDTH, pin.right), bottom: Math.max(top + height, pin.bottom) };
      }
    }
    const [dx, dy] = moveInside(box, room);
    if (!dx && !dy) return;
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
    if (panelOpen && !docked && google && panel.current) google.OverlayView.preventMapHitsAndGesturesFrom(panel.current);
  }, [host, selectedKey, panelOpen, docked, beside, size, google]);

  function pick(id: string) {
    byHand.current = false;
    focusPanel.current = true;
    setDismissed(null);
    setPicked(id);
    onSelect(id);
  }
  function closePanel(returnFocus: boolean) {
    setPicked(null);
    setDismissed(selectedId);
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
      stage.current?.go({ center: place, zoom: camera.zoom }, true);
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
      className={cn("pointer-events-auto transition-[opacity,translate] duration-base ease-out starting:translate-y-2 starting:opacity-0", className)}
    />
  );
  const onGround = (
    <div className="text-base leading-normal" style={{ fontFamily: locale === "ar" ? '"Noto Sans Arabic", var(--font-geist-sans), sans-serif' : "var(--font-geist-sans), sans-serif" }}>
      <Pinned at={center}>
        <span aria-hidden className="absolute h-[3px] w-3.5 -translate-1/2 rounded-full bg-foreground shadow-[0_0_0_1.5px_var(--card)]" />
        <span aria-hidden className="absolute h-3.5 w-[3px] -translate-1/2 rounded-full bg-foreground shadow-[0_0_0_1.5px_var(--card)]" />
        <span aria-hidden className="absolute h-[3px] w-3.5 -translate-1/2 rounded-full bg-foreground" />
      </Pinned>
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
      {!docked && selected && (
        <Pinned key={`panel-${selected.id}`} at={selected.location} className="z-40 visible!">{panelFor("absolute w-80")}</Pinned>
      )}
    </div>
  );
  const note = status === "unavailable" && (
    <div dir={direction} className="surface pointer-events-auto flex max-w-xl flex-wrap items-center gap-x-4 gap-y-1 self-start rounded-lg px-3 py-2 text-[13px] leading-5">
      <p role="status" className="min-w-0 flex-[1_1_13rem] text-muted-foreground">{directory("mapDrawn")}</p>
      {hasGoogleMapsApiKey && <button type="button" onClick={onRetry} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>{t("retry")}</button>}
    </div>
  );
  const key = <MapKey stores={stores} hasLocal={local.some(Boolean)} now={now} folded={docked} />;
  const control = "grid size-11 place-items-center hover:bg-accent focus-visible:-outline-offset-2";
  const floating = cn(buttonVariants({ variant: "ghost" }), "surface-raised pointer-events-auto h-auto min-h-11 max-w-full rounded-full px-4 py-2 whitespace-normal hover:bg-accent");

  return (
    <LayerContext value={layer}>
      <div
        ref={root}
        aria-busy={status === "loading"}
        aria-label={t("map")}
        className="relative isolate h-full w-full overflow-hidden bg-muted [--surface:var(--card)]"
        data-google-map=""
        data-state={status}
        dir="ltr"
        role="region"
      >
        <div ref={canvas} className={cn("group/map absolute inset-0", !ready && "opacity-0")} data-google-map-canvas="" inert={!ready} />
        {!ready && (
          <div ref={drawn} tabIndex={0} role="group" aria-label={t("map")} data-drawn-map className="absolute inset-0 cursor-grab touch-none -outline-offset-2 select-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-brand"
            onClick={event => { if (event.target instanceof Element && !event.target.closest("button, [data-map-still]")) closePanel(false); }}>
            <DrawnGround center={center} radiusMiles={radiusMiles} zoom={zoom} stores={stores} points={points} placed={placed} />
            <div data-drawn-stores />
          </div>
        )}
        {host && createPortal(onGround, host)}

        {/* One column down and one row across, so no control can cover another or Google's credit. */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-col justify-between gap-3" style={{ bottom }}>
          <div className="flex min-h-0 flex-col items-center gap-2" dir={direction}>
            {searchHere && (
              <button type="button" className={floating} onClick={() => { setPicked(null); onSearchArea(searchHere); }}>
                <Search aria-hidden />{t("searchArea")}
              </button>
            )}
            {noneInView && (
              <button type="button" className={floating} onClick={() => { byHand.current = false; setView(last => last && { ...last, movedFrom: null }); if (size) stage.current?.go(fitRadius(center, radiusMiles, size), true); }}>
                {t("showResults", { count: stores.length })}
              </button>
            )}
            <p role="status" className={locating === "failed" ? "surface-raised pointer-events-auto px-4 py-2.5 text-center text-sm" : "sr-only"}>{locating === "failed" && t("locationError")}</p>
          </div>
          <div className="flex min-h-0 flex-col gap-3">
            {docked && !panelOpen && note}
            <div className={cn("flex min-h-0 items-end justify-between gap-x-3 gap-y-2", docked && "flex-wrap", beside && "flex-nowrap")}>
              {docked && beside && panelFor("max-h-full w-104 min-w-0")}
              {docked ? !panelOpen && key : <div className="flex flex-col gap-2">{note}{key}</div>}
              <div className={cn("pointer-events-auto ms-auto flex shrink-0 gap-2", !docked && "flex-col")}>
                <button type="button" aria-label={directory("mapMe")} aria-busy={locating === "busy"} onClick={locate} className={cn("surface-raised", control)}>
                  <LocateFixed aria-hidden className={cn("size-4.5 transition-opacity duration-base", locating === "busy" && "opacity-40")} />
                </button>
                <div className={cn("surface-raised flex overflow-hidden", !docked && "flex-col")}>
                  <button type="button" aria-label={t("zoomIn")} onClick={() => zoomBy(1)} className={cn(control, "border-border", docked ? "order-2 border-l" : "border-b")}><Plus aria-hidden className="size-4.5" /></button>
                  <button type="button" aria-label={t("zoomOut")} onClick={() => zoomBy(-1)} className={control}><Minus aria-hidden className="size-4.5" /></button>
                </div>
              </div>
            </div>
            {docked && !beside && panelFor("w-full")}
          </div>
        </div>
      </div>
    </LayerContext>
  );
}
