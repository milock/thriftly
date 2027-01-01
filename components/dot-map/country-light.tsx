"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { COUNTRY, type Point } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { scoreColor } from "@/lib/score-color";
import { cn } from "@/lib/utils";

export type LightCity = { slug: string; href: string; name: string; count: number; at: Point };
type City = LightCity;
const NO_CITIES: readonly City[] = [];

export type DotSize = readonly [least: number, percent: number, most: number];

/**
 * The pulse: how often it comes, how long one dot takes to light and dim, how much later the
 * east coast starts than the west, and how bright it gets, where 1 is a dot under the pointer.
 */
const EVERY_MS = 5000, PULSE_MS = 1900, LAG_MS = 700, PULSE = 0.42;
/** Around the pointer, in px on screen, so a fingertip and a small map get enough. */
const GLOW = 74, NEAR = 64;
/** As .map-dots in globals.css. */
const DOT_SIZE: DotSize = [2.25, 0.33, 3.5], WHOLE = [0, 0, COUNTRY.width] as const;
/** How fast a dot lets go of its light. */
const FADE_MS = 520;

/**
 * Light over the country. Every five seconds it pulses softly in color, and the dots under a pointer or a finger answer at once. A lit dot takes the color of its store's score.
 * One city name shows at a time, the one next to the pointer, and leads to that city.
 *
 * The grey dots are in the page already, and unless `d` is given they are read from there. This draws only the lit ones, on top of them, and
 * nothing at all while the map is out of sight, somebody is typing, or motion is unwelcome.
 */
export function CountryLight({ levels, d, cities = NO_CITIES, size = DOT_SIZE, view = WHOLE }: {
  levels: string; d?: string; cities?: readonly City[];
  /** The width of a grey dot, as in the page's styles: at least, percent of the map's width, at most. */
  size?: DotSize;
  /** The part of the country the picture shows, in drawing units. */
  view?: readonly [x: number, y: number, width: number];
}) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState<{ city: City; shown: boolean } | null>(null);

  useEffect(() => {
    const element = canvas.current, root = element?.parentElement, context = element?.getContext("2d");
    const path = d ?? root?.parentElement?.querySelector("[data-country-dots],[data-kind-dots]")?.getAttribute("d");
    const [left, top, across] = view;
    if (!element || !root || !context || !path) return;
    const dots: { x: number; y: number; color: string | null; light: number }[] = [];
    let px = 0, py = 0;
    for (const [, dx, dy] of path.matchAll(/m(-?\d+) ?(-?\d+)h0/g)) {
      px += Number(dx); py += Number(dy);
      const level = levels[dots.length];
      dots.push({ x: px, y: py, color: level === "." || !level ? null : scoreColor(40 + (level.charCodeAt(0) - 65) * 2), light: 0 });
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0, scale = 1, radius = 1.5, plain = "", frame = 0, last = 0, rest = 0, seen = false, city: City | null = null;
    let pointer: Point | null = null;

    const typing = () => document.activeElement?.matches("input") ?? false;
    const pulsing = () => seen && !still.matches && !typing() && !document.hidden;
    const wake = () => { clearTimeout(rest); if (!frame && seen) { last = 0; frame = requestAnimationFrame(draw); } };

    function draw(now: number) {
      frame = 0;
      const passed = last ? Math.min(64, now - last) : 16, fade = Math.exp(-passed / FADE_MS), pulse = pulsing() ? now % EVERY_MS : null;
      last = now;
      const glow = GLOW / scale;
      context!.clearRect(0, 0, width, width);
      let lit = false;
      for (const dot of dots) {
        let target = 0;
        if (pulse !== null) {
          // All maps on a page keep one beat, because they share one clock.
          const at = (pulse - Math.min(1, Math.max(0, dot.x / COUNTRY.width)) * LAG_MS) / PULSE_MS;
          if (at > 0 && at < 1) target = (1 - Math.cos(at * 2 * Math.PI)) / 2 * PULSE;
        }
        if (pointer) {
          const off = Math.hypot(dot.x - pointer[0], dot.y - pointer[1]) / glow;
          if (off < 1) target = Math.max(target, (1 + Math.cos(off * Math.PI)) / 2);
        }
        dot.light = Math.max(target, dot.light * fade);
        if (dot.light < 0.02) { dot.light = 0; continue; }
        lit = true;
        context!.globalAlpha = Math.min(1, dot.light * 1.25);
        context!.fillStyle = dot.color ?? plain;
        context!.beginPath();
        context!.arc((dot.x - left) * scale, (dot.y - top) * scale, radius * (1 + dot.light * 0.7), 0, 7);
        context!.fill();
      }
      // Between pulses nothing runs at all.
      if (lit || (pulse !== null && pulse < PULSE_MS + LAG_MS)) frame = requestAnimationFrame(draw);
      else if (pulse !== null) rest = window.setTimeout(wake, EVERY_MS - pulse);
    }
    function measure() {
      const box = element!.getBoundingClientRect(), dense = Math.min(2, devicePixelRatio || 1);
      width = box.width; scale = width / across;
      element!.width = Math.round(box.width * dense); element!.height = Math.round(box.height * dense);
      context!.setTransform(dense, 0, 0, dense, 0, 0);
      // The size the page gives the grey dots.
      radius = Math.min(size[2], Math.max(size[0], width * size[1] / 100)) / 2;
      plain = getComputedStyle(element!).color;
      wake();
    }
    function follow(event: PointerEvent) {
      const box = element!.getBoundingClientRect(), x = (event.clientX - box.left) / scale + left, y = (event.clientY - box.top) / scale + top;
      pointer = [x, y];
      wake();
      // The name stays while the pointer is on its way to it.
      if (event.target instanceof Element && event.target.closest("a")) return;
      const away = (at: Point) => Math.hypot(at[0] - x, at[1] - y) * scale;
      const closest = cities.reduce<City | null>((best, other) => away(other.at) < NEAR && (!best || away(other.at) < away(best.at)) ? other : best, null);
      if (closest === city) return;
      city = closest;
      setNear(before => closest ? { city: closest, shown: true } : before && { ...before, shown: false });
    }
    function leave(event: PointerEvent) {
      pointer = null;
      // After a tap the name waits to be tapped itself.
      if (event.pointerType !== "mouse") return;
      city = null;
      setNear(before => before && { ...before, shown: false });
    }

    const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen) wake(); else { clearTimeout(rest); cancelAnimationFrame(frame); frame = 0; } });
    const resized = new ResizeObserver(measure), theme = new MutationObserver(measure);
    sight.observe(element); resized.observe(element);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    const controller = new AbortController(), { signal } = controller;
    root.addEventListener("pointerdown", follow, { signal });
    root.addEventListener("pointermove", follow, { signal });
    for (const end of ["pointerleave", "pointercancel"] as const) root.addEventListener(end, leave, { signal });
    root.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") pointer = null; }, { signal });
    for (const change of ["focusout", "visibilitychange"]) document.addEventListener(change, wake, { signal });
    still.addEventListener("change", wake, { signal });
    return () => { cancelAnimationFrame(frame); clearTimeout(rest); sight.disconnect(); resized.disconnect(); theme.disconnect(); controller.abort(); };
  }, [levels, d, cities, size, view]);

  const at = near?.city.at, right = !!at && at[0] > COUNTRY.width * 0.72;
  return (
    <div dir="ltr" className="absolute inset-0 touch-pan-y">
      <canvas ref={canvas} aria-hidden data-country-light className="pointer-events-none absolute inset-0 size-full text-foreground/35" />
      {near && at && (
        // The list of cities on the page has the same links for the keyboard and for screen readers.
        <div aria-hidden key={near.city.slug} className="pointer-events-none absolute" style={{ left: `${at[0] / COUNTRY.width * 100}%`, top: `${at[1] / COUNTRY.height * 100}%` }}>
          {/* The spot on the map and the name are one link, so both turn green together. */}
          <Link data-country-city={near.city.slug} href={near.city.href} prefetch={false} tabIndex={-1} className={cn("group/city absolute", near.shown ? "pointer-events-auto" : "pointer-events-none")}>
            <span className="absolute size-9 -translate-1/2 rounded-full pointer-coarse:size-11" />
            <span className={cn("absolute size-2 -translate-1/2 rounded-full border-2 border-background bg-foreground transition-[opacity,background-color] duration-base group-hover/city:bg-brand starting:opacity-0", !near.shown && "opacity-0")} />
            <span className={cn("absolute bottom-2.5 flex min-h-8 items-center gap-1.5 rounded-full bg-popover/90 px-3 text-[0.8125rem] leading-none whitespace-nowrap shadow-(--raised) backdrop-blur-sm select-none transition-[opacity,translate,scale,background-color,color] duration-base ease-out group-hover/city:bg-brand group-hover/city:text-brand-foreground group-active/city:scale-97 starting:translate-y-1 starting:opacity-0 pointer-coarse:min-h-11 pointer-coarse:px-4", right ? "-right-3" : "-left-3", !near.shown && "translate-y-1 opacity-0")}>
              <span className="font-medium"><bdi>{near.city.name}</bdi></span>
              <span className="tabular text-muted-foreground transition-colors group-hover/city:text-brand-foreground" dir={locale === "ar" ? "rtl" : "ltr"}>{t("mapStores", { n: near.city.count, count: formatCount(near.city.count, locale) })}</span>
            </span>
          </Link>
        </div>
      )}
    </div>
  );
}
