"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { hasGoogleMapsApiKey, loadGooglePlaces, onGoogleMapsAuthFailure } from "@/lib/google-maps-loader";
import { cn } from "@/lib/utils";

type PanelState = "waiting" | "loading" | "ready" | "unavailable";

const TIMEOUT_MS = 12_000;
const CONTENT = [
  "gmp-place-media", "gmp-place-rating", "gmp-place-opening-hours", "gmp-place-popular-times",
  "gmp-place-reviews", "gmp-place-attribution",
] as const;

/**
 * Google's own live panel for a confirmed place: photos, rating, hours, busy times and
 * reviews. Google renders it in the browser, and nothing from it is read, copied or kept.
 * The page keeps no place for it: the section, heading included, exists once Google has
 * answered. It loads well before the visitor reaches it, so nothing they are reading moves.
 *
 * Each load counts toward the monthly allowance, so the panel waits until it is a screen away
 * and the visitor has done something. Scrapers that only render the page never load it.
 */
export function GooglePanel({ placeId, className }: { placeId: string; className?: string }) {
  const t = useTranslations("store");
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
    }, { rootMargin: "800px 0px" });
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

  if (state === "unavailable") return null;
  return (
    <section ref={section} data-google-panel={state} aria-label={state === "ready" ? t("googleLabel") : undefined} className={cn("relative", state === "ready" && className)}>
      {state === "ready" && <h2 className="mb-4 text-2xl font-semibold tracking-tight">{t("googleLabel")}</h2>}
      {/* Google measures the panel while it loads, so it is kept out of sight, not removed. */}
      <div ref={host} className={`google-place-panel ${state === "ready" ? "max-w-2xl" : "invisible absolute inset-x-0 top-0 h-0 overflow-hidden"}`} />
    </section>
  );
}
