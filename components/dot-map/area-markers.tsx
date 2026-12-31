"use client";

import type { CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { markerOpen, type Placed } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { useCurrentMinute } from "@/lib/use-current-minute";
import { cn } from "@/lib/utils";
import type { MapMarker } from "./area-map";

export type PlacedMarker = Omit<MapMarker, "location" | "name"> & { at: [narrow: Placed, wide: Placed] };

/** The numbered markers of an area map: the part that can be tapped, and that knows what is open. Sizes are in px because the layout is worked out in px. */
export function AreaMarkers({ markers, activeId }: { markers: readonly PlacedMarker[]; activeId?: string }) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const now = useCurrentMinute();
  return markers.map(({ id, label, number, href, hours, timezone, at: [narrow, wide] }) => {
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
        className={cn("map-marker map-pin press absolute flex size-[26px] -translate-1/2 items-center justify-center rounded-full border text-[13px] leading-none font-semibold tabular-nums", active ? "z-10 border-foreground bg-foreground text-background" : open ? "border-brand bg-brand text-brand-foreground" : "border-foreground/50 bg-card text-foreground")}
        style={{ "--x": `${narrow.x}%`, "--y": `${narrow.y}%`, "--hit": `${narrow.hit}px`, "--x-wide": `${wide.x}%`, "--y-wide": `${wide.y}%`, "--hit-wide": `${wide.hit}px` } as CSSProperties}
      >
        {number !== undefined && formatCount(number, locale)}
      </Tag>
    );
  });
}
