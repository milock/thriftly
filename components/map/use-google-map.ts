import { useEffect, useEffectEvent, useState, type RefObject } from "react";
import { hasGoogleMapsApiKey, loadGoogleMaps, onGoogleMapsAuthFailure } from "@/lib/google-maps-loader";
import { DARK_MAP, googlePoint, googleStage, LIGHT_MAP } from "./google-stage";
import type { Camera, Stage } from "./view";

const LOAD_TIMEOUT_MS = 12_000;
const METERS_PER_MILE = 1609.344;

export type MapStatus = "loading" | "ready" | "unavailable";
type GoogleMap = { map: google.maps.Map; circle: google.maps.Circle; OverlayView: typeof google.maps.OverlayView; stage: Stage };

/**
 * Loads one Google map into `canvas`. It stays hidden until its first tiles are in, then
 * takes over at the camera the drawn map has at that moment.
 */
export function useGoogleMap({ canvas, locale, dark, start, search, on }: {
  canvas: RefObject<HTMLDivElement | null>;
  locale: string;
  dark: boolean;
  /** Null until the map has a size. */
  start: () => Camera | null;
  search: { lat: number; lon: number; radiusMiles: number };
  on: { hand(): void; idle(): void; tap(): void };
}): { status: MapStatus; google: GoogleMap | null } {
  const [google, setGoogle] = useState<GoogleMap | null>(null);
  const [status, setStatus] = useState<MapStatus>(hasGoogleMapsApiKey ? "loading" : "unavailable");
  const styles = dark ? DARK_MAP : LIGHT_MAP;
  const camera = useEffectEvent(start);
  const hand = useEffectEvent(on.hand), idle = useEffectEvent(on.idle), tap = useEffectEvent(on.tap);
  const options = useEffectEvent((from: Camera): google.maps.MapOptions => ({
    center: googlePoint(from.center),
    zoom: from.zoom,
    renderingType: "RASTER",
    backgroundColor: "transparent",
    disableDefaultUI: true,
    clickableIcons: false,
    gestureHandling: "greedy",
    styles,
  }));

  useEffect(() => {
    const element = canvas.current;
    if (!element || !hasGoogleMapsApiKey) return;
    let active = true, started = false, failed = false, shown = false;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let circle: google.maps.Circle | undefined;
    const listeners: google.maps.MapsEventListener[] = [];

    function unavailable() {
      if (!active || failed) return;
      failed = true;
      clearTimeout(watchdog);
      setStatus("unavailable");
    }
    async function initialize(element: HTMLDivElement) {
      try {
        const { Map, Circle, OverlayView } = await loadGoogleMaps(locale);
        const from = camera();
        if (!active || failed || !from) return;
        const map = new Map(element, options(from)), stage = googleStage(map, from);
        circle = new Circle({ map, clickable: false });
        listeners.push(
          map.addListener("tilesloaded", () => {
            if (!active || failed || shown) return;
            shown = true;
            clearTimeout(watchdog);
            // The person may have moved the drawn map while the streets were loading.
            const now = camera();
            if (now) stage.go({ center: now.center, zoom: Math.round(now.zoom) }, false);
            setStatus("ready");
          }),
          map.addListener("dragstart", hand),
          map.addListener("idle", () => { if (shown) idle(); }),
          map.addListener("click", tap),
        );
        setGoogle({ map, circle, OverlayView, stage });
      } catch {
        unavailable();
      }
    }
    // A hidden tab has no size. Starting there would load a map nobody sees.
    const observer = new ResizeObserver(startWhenVisible);
    function startWhenVisible() {
      if (started || !element?.clientWidth || !element.clientHeight) return;
      started = true;
      observer.disconnect();
      // Slow is not broken: say so after a while, and still take the streets when they come.
      watchdog = setTimeout(() => { if (active && !failed) setStatus("unavailable"); }, LOAD_TIMEOUT_MS);
      void initialize(element);
    }
    function keyboardPan(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest("button, a, [role='dialog']")) return;
      if (event.key.startsWith("Arrow")) hand();
    }

    const removeAuthListener = onGoogleMapsAuthFailure(unavailable);
    observer.observe(element);
    startWhenVisible();
    element.addEventListener("keydown", keyboardPan, true);
    return () => {
      active = false;
      observer.disconnect();
      clearTimeout(watchdog);
      removeAuthListener();
      element.removeEventListener("keydown", keyboardPan, true);
      listeners.forEach(listener => listener.remove());
      circle?.setMap(null);
      element.replaceChildren();
    };
  }, [canvas, locale]);

  useEffect(() => {
    if (!google) return;
    google.map.setOptions({ styles });
    const color = dark ? "#a1a1aa" : "#52525b";
    google.circle.setOptions({ strokeColor: color, strokeOpacity: dark ? 0.7 : 0.5, strokeWeight: 1.5, fillColor: color, fillOpacity: 0.05 });
  }, [google, dark, styles]);

  useEffect(() => {
    google?.circle.setOptions({ center: { lat: search.lat, lng: search.lon }, radius: search.radiusMiles * METERS_PER_MILE });
  }, [google, search.lat, search.lon, search.radiusMiles]);

  return { status, google: status === "ready" ? google : null };
}
