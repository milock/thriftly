"use client";

import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { markerOpen, type Side } from "@/lib/dot-map";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";
import type { MapMarker } from "./area-map";

export type MarkerSpot = { x: number; y: number; hit: number; side?: Side };

// Physical sides: a map does not mirror in Arabic. The offsets start at the edge of a 26px
// marker, or at the point itself for the center mark.
const SIDE: Record<Side, [marker: string, mark: string]> = {
  end: ["left-full top-1/2 -ml-1 -translate-y-1/2", "left-2.5 -translate-y-1/2"],
  start: ["right-full top-1/2 -mr-1 -translate-y-1/2", "right-2.5 -translate-y-1/2"],
  above: ["bottom-full left-1/2 -mb-1.5 -translate-x-1/2", "bottom-1.5 -translate-x-1/2"],
  below: ["left-1/2 top-full -mt-1.5 -translate-x-1/2", "top-1.5 -translate-x-1/2"],
};

export function MapName({ side, wide, mark, children }: { side: Side; wide: boolean; mark?: boolean; children: string }) {
  return <span aria-hidden className={cn("map-halo absolute text-[0.8125rem] leading-[1.125rem] font-medium whitespace-nowrap", SIDE[side][mark ? 1 : 0], wide ? "hidden @lg:block" : "@lg:hidden")}><bdi>{children}</bdi></span>;
}

/** The part of an area map that can be tapped, and that knows what is open. */
export function AreaMarkers({ markers, activeId }: { markers: (Omit<MapMarker, "location"> & { at: [narrow: MarkerSpot, wide: MarkerSpot] })[]; activeId?: string }) {
  const t = useTranslations("ui");
  const now = useCurrentMinute();
  return markers.map(({ id, label, number, name, href, hours, timezone, at }) => {
    const [narrow, wide] = at;
    const open = !!now && markerOpen(hours, timezone, now);
    const active = id === activeId;
    const Tag = href ? "a" : "span";
    return (
      <Tag
        key={id}
        data-map-marker={id}
        data-open={open || undefined}
        href={href}
        aria-label={open ? `${label}. ${t("open")}` : label}
        role={href ? undefined : "img"}
        aria-current={active || undefined}
        className={cn("map-marker press absolute flex size-6.5 -translate-1/2 items-center justify-center rounded-full", active && "z-10")}
        style={{ "--x": `${narrow.x}%`, "--y": `${narrow.y}%`, "--hit": `${narrow.hit}px`, "--x-wide": `${wide.x}%`, "--y-wide": `${wide.y}%`, "--hit-wide": `${wide.hit}px` } as CSSProperties}
      >
        {number === undefined
          ? <span className={cn("size-2.5 rounded-full border-2 border-foreground", active ? "bg-foreground" : "bg-card")} />
          : <span className={cn("tabular flex size-full items-center justify-center rounded-full border text-[0.8125rem] leading-none font-semibold transition-colors", active ? "border-foreground bg-foreground text-background" : open ? "border-brand bg-brand text-brand-foreground" : "border-foreground/45 bg-card text-foreground")}>{number}</span>}
        {name && at.map(({ side }, layout) => side && <MapName key={layout} side={side} wide={!!layout}>{name}</MapName>)}
      </Tag>
    );
  });
}
