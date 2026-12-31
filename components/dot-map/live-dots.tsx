"use client";

import { useMemo } from "react";
import { openGroups, type HoursGroups } from "@/lib/dot-map";
import { useCurrentMinute } from "@/lib/use-current-minute";

/** Which groups are open at this minute, or null in the prerendered page. */
export function useOpenGroups({ zones, groups }: Pick<HoursGroups, "zones" | "groups">): Set<number> | null {
  const minute = useCurrentMinute()?.getTime() ?? null;
  return useMemo(() => minute === null ? null : openGroups({ zones, groups }, new Date(minute)), [minute, zones, groups]);
}

/** Dots as SVG paths, one for each set of stores that open and close together. Open sets are drawn again on top, green (and a little larger on an area map, so color is not the only sign). */
export function LiveDots({ dots: { zones, groups, unknown }, sweep }: { dots: HoursGroups; sweep?: boolean }) {
  const open = useOpenGroups({ zones, groups });
  return <>
    <g className="stroke-dot">
      <path d={unknown.d} />
      {groups.map(({ d }, i) => <path key={i} d={d} />)}
    </g>
    {open && zones.map((zone, z) => (
      <g key={zone} className="map-light stroke-brand" style={sweep ? { animationDelay: `${z * 60}ms` } : undefined}>
        {groups.map((group, i) => group.zone === z && open.has(i) && <path key={i} d={group.d} />)}
      </g>
    ))}
  </>;
}
