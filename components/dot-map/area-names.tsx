import type { CSSProperties } from "react";
import type { NameSpot, Point } from "@/lib/dot-map";
import { cn } from "@/lib/utils";
import type { MapMarker } from "./area-map";

/** The CSS translate that puts a name beside its point. Physical sides: a map does not mirror in Arabic. */
const shift = ({ dx, dy, gap }: NameSpot) => [dx, dy].map(side => `calc(${(side - 1) * 50}% + ${side * gap}px)`).join(" ");

/** The city names of a state map. A name has no mark of its own, because only stores are dots. One with no room is left out; the list beside the map has it. */
export function AreaNames({ names, activeId }: { names: readonly (Pick<MapMarker, "id" | "label" | "name" | "href"> & { at: Point; spots: (NameSpot | undefined)[] })[]; activeId?: string }) {
  return names.map(({ id, label, name, href, at, spots: [narrow, wide] }) => {
    if (!narrow && !wide) return null;
    const active = id === activeId;
    const Tag = href ? "a" : "span";
    return (
      <Tag
        key={id}
        data-map-marker={id}
        href={href}
        aria-label={label === name ? undefined : label}
        aria-current={active || undefined}
        className={cn("map-marker map-name map-halo absolute rounded-sm text-[13px] leading-[18px] font-medium whitespace-nowrap", active && "underline decoration-2 underline-offset-3", !narrow && "@max-lg:hidden", !wide && "@lg:hidden")}
        style={{ "--x": `${at[0]}%`, "--y": `${at[1]}%`, "--x-wide": `${at[0]}%`, "--y-wide": `${at[1]}%`, "--hit": `${narrow?.hit}px`, "--hit-wide": `${wide?.hit}px`, "--shift": narrow && shift(narrow), "--shift-wide": wide && shift(wide) } as CSSProperties}
      >
        <bdi>{name}</bdi>
      </Tag>
    );
  });
}

/** The mark at a city's center, with its name. */
export function CenterMark({ at, name, spots }: { at: Point; name?: string; spots: (NameSpot | undefined)[] }) {
  return (
    <span aria-hidden className="absolute" style={{ left: `${at[0]}%`, top: `${at[1]}%` }}>
      <span className="absolute top-0 left-0 h-0.5 w-3 -translate-1/2 bg-foreground" /><span className="absolute top-0 left-0 h-3 w-0.5 -translate-1/2 bg-foreground" />
      {name && spots.map((spot, layout) => spot && <span key={layout} className={cn("map-halo absolute top-0 left-0 text-[13px] leading-[18px] font-medium whitespace-nowrap", layout ? "hidden @lg:block" : "@lg:hidden")} style={{ translate: shift(spot) }}><bdi>{name}</bdi></span>)}
    </span>
  );
}
