"use client";

import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from "react";
import type { Point } from "@/lib/dot-map";
import type { LatLng } from "@/lib/types";

type Item = { node: HTMLElement; at: LatLng; dx: number; dy: number; label: boolean };
type Projection = { place(at: LatLng): Point | null; away?(at: LatLng, label: boolean): boolean };

/**
 * Everything fixed to a place on the ground. Positions are written straight to the
 * elements, so a drag never waits for React.
 */
export class PinnedLayer {
  private items = new Set<Item>();
  private projection: Projection | null = null;

  add(item: Item) {
    this.items.add(item);
    this.put(item);
    return () => { this.items.delete(item); };
  }
  project(projection: Projection) {
    this.projection = projection;
    this.items.forEach(item => this.put(item));
  }
  private put({ node, at, dx, dy, label }: Item) {
    const point = this.projection?.place(at);
    if (!point) return;
    node.style.transform = `translate(${Math.round(point[0] + dx)}px, ${Math.round(point[1] + dy)}px)`;
    node.toggleAttribute("data-away", this.projection?.away?.(at, label) ?? false);
  }
}

export const LayerContext = createContext<PinnedLayer | null>(null);

/** Children sit around the point: center them on this element's top left corner. A label goes as soon as its place does. */
export function Pinned({ at: { lat, lon }, dx = 0, dy = 0, label = false, className, children }: { at: LatLng; dx?: number; dy?: number; label?: boolean; className?: string; children: ReactNode }) {
  const layer = useContext(LayerContext);
  const node = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => layer && node.current ? layer.add({ node: node.current, at: { lat, lon }, dx, dy, label }) : undefined, [layer, lat, lon, dx, dy, label]);
  // Out of view is also out of the tab order. While the map moves, everything shows.
  return <div ref={node} className={`absolute top-0 left-0 size-0 data-away:invisible group-data-moving/map:visible! ${className ?? ""}`}>{children}</div>;
}
