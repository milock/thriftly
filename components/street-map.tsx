"use client";

import { Minus, Plus, X } from "lucide-react";
import type { GeoJSONSource, Map as StreetMapView } from "maplibre-gl";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { OpenToday } from "@/components/open-today";
import { ScoreRamp } from "@/components/score-ramp";
import { ScoreTile } from "@/components/thrift-score";
import { MAP_COLORS, MAP_CREDIT, mapStyle } from "@/lib/map-style";
import { formatCount } from "@/lib/format";
import { scoreColor } from "@/lib/score-color";
import { shownScore } from "@/lib/score-view";
import { unpackDots } from "@/lib/map-dots";
import type { LatLng, StoreScore } from "@/lib/types";
import { cn } from "@/lib/utils";

export type MapStore = { id: string; at: LatLng; name: string; place?: string; href?: string | null; score: StoreScore; hours?: string; zone?: string };

/** A town on the map of a state, where one store is too small to pick. */
export type MapPlace = { id: string; at: LatLng; name: string; href: string; count: number };
/** How far from a town a pick may land, in px. */
const PLACE_REACH = 56;

const isVisible = (visible: string | undefined, id: string) => visible === undefined || visible.split(" ").includes(id);
const control = "grid size-10 place-items-center hover:bg-accent focus-visible:-outline-offset-2 pointer-coarse:size-11";

/**
 * Streets in the site's greys with a small pin for each store, in the color of its Thrift score.
 * Pick a pin and the store shows at the bottom. The streets load only once the map is about to
 * be seen. Everything on it is also in the list it stands beside.
 */
export function StreetMap({ stores = [], dots = "", places = [], closest = 14, label, active, visible, fit, here, onPoint, className }: {
  stores?: readonly MapStore[];
  /** The many stores of a state, from packDots in lib/map-dots.ts. They are only looked at: a pick finds a town. */
  dots?: string;
  places?: readonly MapPlace[];
  /** The nearest the map starts, as a zoom level. */
  closest?: number;
  label: string;
  /** The store to point out, because the list beside the map is on it. */
  active?: string | null;
  /** Only these ids, with spaces between, when the list is filtered. One text compares by value, so the pins change only when it does. */
  visible?: string;
  /** The stores to have in view at first. All of them, unless told. */
  fit?: readonly string[];
  /** The store this page is about. Its pin is larger and is not a link. */
  here?: string;
  onPoint?: (id: string | null) => void;
  className?: string;
}) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const dark = useTheme().resolvedTheme === "dark";
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<StreetMapView | null>(null);
  const [state, setState] = useState<"waiting" | "ready" | "failed">("waiting");
  const [picked, setPicked] = useState<string | null>(null);
  const open = stores.find(store => store.id === picked && store.id !== here && isVisible(visible, store.id));
  const place = open ? undefined : places.find(({ id }) => id === picked);
  const marked = active ?? open?.id ?? here ?? "";

  const data = useMemo(() => ({
    type: "FeatureCollection" as const,
    // The best stores are drawn last, on top of the others.
    features: stores.filter(store => isVisible(visible, store.id)).toReversed().map(store => {
      const score = shownScore(store.score);
      return { type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [store.at.lon, store.at.lat] }, properties: { id: store.id, ...(score === null ? {} : { color: scoreColor(score) }) } };
    }),
  }), [stores, visible]);

  /** The pins, over whichever style is on. */
  const dress = useEffectEvent((view: StreetMapView) => {
    if (view.getSource("stores")) return;
    const color = MAP_COLORS[dark ? "dark" : "light"], paint = (radius: number) => ({
      "circle-color": ["coalesce", ["get", "color"], color.none] as never, "circle-stroke-color": color.pin,
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, radius * 0.8, 13, radius] as never,
      "circle-stroke-width": 1.5,
    });
    view.addSource("stores", { type: "geojson", data });
    if (dots) {
      view.addSource("dots", { type: "geojson", data: { type: "FeatureCollection", features: unpackDots(dots).map(({ at, score }) => ({ type: "Feature", geometry: { type: "Point", coordinates: [at.lon, at.lat] }, properties: score === null ? {} : { color: scoreColor(score) } })) } });
      view.addLayer({ id: "dots", type: "circle", source: "dots", paint: { ...paint(1), "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2, 7, 3.2, 10, 5, 13, 6.5], "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 6, 0.4, 10, 1.5] } }, view.getStyle().layers.find(({ type }) => type === "symbol")?.id);
    }
    view.addLayer({ id: "pins", type: "circle", source: "stores", paint: paint(6.5) });
    // Place names keep clear of the pins: a name makes way for text drawn above it, and this text cannot be seen.
    view.addLayer({ id: "room", type: "symbol", source: "stores", layout: { "text-field": "O", "text-font": ["Noto Sans Regular"], "text-size": 13, "text-allow-overlap": true }, paint: { "text-opacity": 0 } });
    view.addLayer({ id: "marked", type: "circle", source: "stores", filter: ["==", ["get", "id"], marked], paint: { ...paint(10.5), "circle-stroke-width": 2.5 } });
  });
  /** The town nearest a pick, when it is near enough to be the one meant. */
  const placeAt = useEffectEvent((view: StreetMapView, spot: { x: number; y: number }) => {
    const away = places.map(({ id, at }) => { const { x, y } = view.project([at.lon, at.lat]); return { id, px: Math.hypot(x - spot.x, y - spot.y) }; }).sort((a, b) => a.px - b.px)[0];
    return away && away.px < PLACE_REACH ? away.id : null;
  });
  const point = useEffectEvent((id: string | null) => onPoint?.(id));
  const start = useEffectEvent(() => {
    const shown = [...(fit ? stores.filter(store => fit.includes(store.id)) : stores), ...unpackDots(dots)], lons = shown.map(store => store.at.lon), lats = shown.map(store => store.at.lat);
    return { style: mapStyle(dark), fitBoundsOptions: { padding: 36, maxZoom: closest }, bounds: [[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]] as [[number, number], [number, number]] };
  });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let gone = false, view: StreetMapView | undefined;
    async function load(element: HTMLDivElement) {
      try {
        const library = await import("maplibre-gl");
        if (gone) return;
        library.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
        view = new library.Map({
          container: element, ...start(), minZoom: 3, maxZoom: 18,
          // The wheel and one finger scroll the page. Two fingers, a mouse and the buttons move the map.
          scrollZoom: false, dragPan: window.matchMedia("(pointer: fine)").matches, dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: false,
        });
        const made = view;
        made.touchZoomRotate.disableRotation();
        made.keyboard.disableRotation();
        made.on("style.load", () => dress(made));
        made.once("idle", () => setState("ready"));
        const at = (point: { x: number; y: number }) => made.getLayer("pins") ? made.queryRenderedFeatures([[point.x - 9, point.y - 9], [point.x + 9, point.y + 9]], { layers: ["pins"] })[0]?.properties.id as string | undefined ?? null : null;
        let last: string | null = null;
        made.on("mousemove", ({ point: spot }) => { const id = at(spot) ?? placeAt(made, spot); if (id === last) return; last = id; made.getCanvas().style.cursor = id ? "pointer" : ""; point(id); });
        made.on("mouseout", () => { last = null; point(null); });
        made.on("click", ({ point: spot }) => setPicked(at(spot) ?? placeAt(made, spot)));
        setMap(made);
      } catch {
        // Without WebGL there is no map to draw. The list has every store.
        if (!gone) setState("failed");
      }
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      void load(element);
    }, { rootMargin: "200px" });
    observer.observe(element);
    return () => { gone = true; observer.disconnect(); view?.remove(); setMap(null); };
  }, []);

  const styled = useRef(dark);
  useEffect(() => {
    if (!map || styled.current === dark) return;
    styled.current = dark;
    map.setStyle(mapStyle(dark), { diff: false });
  }, [map, dark]);
  useEffect(() => { map?.getSource<GeoJSONSource>("stores")?.setData(data); }, [map, data]);
  useEffect(() => { if (map?.getLayer("marked")) map.setFilter("marked", ["==", ["get", "id"], marked]); }, [map, marked]);

  return (
    <div ref={box} role="group" aria-label={label} data-street-map={state} dir="ltr" onKeyDown={event => { if (event.key === "Escape") setPicked(null); }} className={cn("surface relative isolate overflow-hidden bg-muted", className)}>
      <div ref={canvas} className={cn("absolute inset-0 transition-opacity duration-slow", state !== "ready" && "opacity-0")} />
      {state === "ready" && <div className="surface-raised pointer-events-none absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs leading-4 text-muted-foreground"><ScoreRamp /></div>}
      {state === "ready" && <div className="surface-raised absolute top-3 right-3 flex flex-col overflow-hidden rounded-lg">
        <button type="button" aria-label={t("zoomIn")} onClick={() => map?.zoomIn()} className={cn(control, "border-b border-border")}><Plus aria-hidden className="size-4" /></button>
        <button type="button" aria-label={t("zoomOut")} onClick={() => map?.zoomOut()} className={control}><Minus aria-hidden className="size-4" /></button>
      </div>}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-start">
        {(open || place) && (
          <div key={picked} dir={locale === "ar" ? "rtl" : "ltr"} data-map-picked={picked} className="surface-raised pointer-events-auto m-3 mb-1 flex w-[min(22rem,calc(100%-1.5rem))] items-start gap-3 p-3 transition-[opacity,translate] duration-base ease-out starting:translate-y-2 starting:opacity-0">
            {open && <ScoreTile score={open.score} />}
            <div className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
              <p className="type-row break-words"><PickName href={open ? open.href : place?.href}><bdi>{(open ?? place)?.name}</bdi></PickName></p>
              {open?.place && <p className="text-muted-foreground"><bdi dir="ltr">{open.place}</bdi></p>}
              {open ? <OpenToday hours={open.hours} timezone={open.zone} /> : place && <p className="tabular text-muted-foreground">{t("mapStores", { n: place.count, count: formatCount(place.count, locale) })}</p>}
            </div>
            <button type="button" aria-label={t("close")} onClick={() => setPicked(null)} className="press -m-2 grid size-10 shrink-0 place-items-center text-muted-foreground hover:text-foreground"><X aria-hidden className="size-4" /></button>
          </div>
        )}
        <div className="flex w-full items-end justify-end px-3 pb-1.5 text-[0.6875rem] leading-4 text-muted-foreground">
          {state === "ready" && <span className="pointer-events-auto -me-1.5 rounded-sm bg-card/80 px-1.5 text-end">{MAP_CREDIT.map(([name, href], i) => <span key={name}>{i > 0 && " "}<a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline">{name}</a></span>)}</span>}
        </div>
      </div>
    </div>
  );
}

function PickName({ href, children }: { href?: string | null; children: ReactNode }) {
  return href ? <a data-store-page href={href} className="underline decoration-foreground/25 underline-offset-4 hover:decoration-current">{children}</a> : children;
}
