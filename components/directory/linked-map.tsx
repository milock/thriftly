"use client";

import { useRef, type ReactNode, type SyntheticEvent } from "react";

/**
 * A list and its map, side by side. Pointing at or tabbing to a place in one marks it in the
 * other: rows carry `data-place`, the map's names and markers `data-map-marker`.
 */
export function LinkedMap({ className, children }: { className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const mark = ({ target, type }: SyntheticEvent) => {
    const leaving = type === "mouseleave" || type === "blur";
    const on = leaving ? null : (target as Element).closest?.("[data-place], [data-map-marker]");
    const id = on?.getAttribute("data-place") ?? on?.getAttribute("data-map-marker");
    root.current?.querySelectorAll("[data-place], [data-map-marker]").forEach(place =>
      place.toggleAttribute("data-linked", !!id && (place.getAttribute("data-place") ?? place.getAttribute("data-map-marker")) === id));
  };
  return <div ref={root} className={className} onMouseOver={mark} onMouseLeave={mark} onFocus={mark} onBlur={mark}>{children}</div>;
}
