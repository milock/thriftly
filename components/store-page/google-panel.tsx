"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { ExternalLink } from "lucide-react";
import { hasGoogleMapsApiKey, loadGooglePlaces, onGoogleMapsAuthFailure } from "@/lib/google-maps-loader";

type PanelState = "waiting" | "loading" | "ready" | "unavailable";

const TIMEOUT_MS = 12_000;
const CONTENT = [
  "gmp-place-media", "gmp-place-rating", "gmp-place-opening-hours", "gmp-place-popular-times",
  "gmp-place-reviews", "gmp-place-attribution",
] as const;

/**
 * Google's own live panel for a confirmed place: photos, rating, hours, busy times and
 * reviews. Google renders it in the browser, and nothing from it is read, copied or kept.
 *
 * Each load counts toward the monthly allowance, so the panel waits until it is on screen
 * and the visitor has done something. Scrapers that only render the page never load it.
 */
export function GooglePanel({ placeId, mapsUrl }: { placeId: string; mapsUrl: string }) {
  const locale = useLocale();
  const section = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<PanelState>(hasGoogleMapsApiKey ? "waiting" : "unavailable");

  useEffect(() => {
    const element = section.current;
    if (!hasGoogleMapsApiKey || !element) return;
    let visible = false, active = false, started = false, over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let panel: HTMLElement | undefined;
    const gestures = ["pointermove", "pointerdown", "touchstart", "wheel", "scroll", "keydown"] as const;
    function finish(next: PanelState) {
      if (over) return;
      clearTimeout(timer);
      if (next === "unavailable") { over = true; panel?.remove(); }
      setState(next);
    }
    function fail() { finish("unavailable"); }
    async function start() {
      if (started || !visible || !active) return;
      started = true;
      stopWaiting();
      setState("loading");
      timer = setTimeout(fail, TIMEOUT_MS);
      try {
        await loadGooglePlaces(locale);
        if (over) return;
        panel = document.createElement("gmp-place-details");
        const request = document.createElement("gmp-place-details-place-request");
        request.setAttribute("place", placeId);
        panel.append(request, ...CONTENT.map(name => {
          const part = document.createElement(name);
          if (name === "gmp-place-media") part.setAttribute("lightbox-preferred", "");
          if (name === "gmp-place-attribution") {
            part.setAttribute("light-scheme-color", "black");
            part.setAttribute("dark-scheme-color", "white");
          }
          return part;
        }));
        panel.addEventListener("gmp-load", () => finish("ready"), { once: true });
        panel.addEventListener("gmp-error", fail, { once: true });
        host.current?.append(panel);
      } catch { fail(); }
    }
    function onGesture() { active = true; void start(); }
    function stopWaiting() {
      observer.disconnect();
      gestures.forEach(name => window.removeEventListener(name, onGesture));
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      void start();
    }, { rootMargin: "200px 0px" });
    observer.observe(element);
    gestures.forEach(name => window.addEventListener(name, onGesture, { passive: true }));
    const stopAuth = onGoogleMapsAuthFailure(fail);
    return () => {
      over = true;
      clearTimeout(timer);
      stopWaiting();
      stopAuth();
      panel?.remove();
    };
  }, [locale, placeId]);

  return (
    <div ref={section} data-google-panel={state} className="relative">
      {/* Google measures the panel while it loads, so it is kept out of sight, not removed. */}
      <div ref={host} className={`google-place-panel ${state === "ready" ? "" : "invisible absolute inset-x-0 top-0 h-0 overflow-hidden"}`} />
      {state !== "ready" && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {state !== "unavailable" && (
            <div className={`grid h-44 grid-cols-3 grid-rows-2 gap-1 ${state === "loading" ? "animate-pulse motion-reduce:animate-none" : ""}`} aria-hidden>
              <span className="col-span-2 row-span-2 bg-muted" /><span className="bg-muted" /><span className="bg-muted" />
            </div>
          )}
          <div className="p-5">
            <p role="status" className="text-sm leading-relaxed text-muted-foreground">
              {state === "unavailable" ? "Google’s photos and reviews for this store can’t be shown here right now." : "Photos, reviews and busy times for this store load from Google."}
            </p>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline">
              See them on Google Maps<ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
