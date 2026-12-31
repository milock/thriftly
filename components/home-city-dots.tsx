"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { openGroups } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { useCurrentMinute } from "@/lib/use-current-minute";

/** Drawing units, which are px at the normal text size: dot to dot, and the extra room after each block of ten. */
const STEP = 11, BLOCK = 6, DOT = 8;
/** Dots stand two high and five across in a block. */
const along = (column: number) => column * STEP + Math.floor(column / 5) * BLOCK;
const DASHES = `${`0 ${STEP} `.repeat(4)}0 ${STEP + BLOCK}`;

/** The first `n` dots, filled column by column so a block of ten is complete before the next one starts. */
const Dots = ({ n }: { n: number }) => [Math.ceil(n / 2), Math.floor(n / 2)].map((across, row) =>
  across > 0 && <path key={row} d={`M${DOT / 2} ${DOT / 2 + row * STEP}h${along(across - 1) + 0.01}`} strokeDasharray={DASHES} />);

/** A city's stores as dots, the open ones first and green once the browser knows the time. */
export function HomeCityDots({ total, zones, groups }: { total: number; zones: string[]; groups: { zone: number; week: string; count: number }[] }) {
  const t = useTranslations("pages");
  const locale = useLocale();
  const minute = useCurrentMinute()?.getTime() ?? null;
  const open = useMemo(() => {
    if (minute === null) return 0;
    const lit = openGroups({ zones, groups: groups.map(group => ({ ...group, d: "" })) }, new Date(minute));
    return groups.reduce((sum, group, i) => lit.has(i) ? sum + group.count : sum, 0);
  }, [minute, zones, groups]);
  const width = along(Math.ceil(total / 2) - 1) + DOT, height = STEP + DOT;
  return <>
    {open > 0 && <span className="tabular type-support ms-auto font-medium text-brand">{t("landing.cityOpen", { n: open, count: formatCount(open, locale) })}</span>}
    <span aria-hidden className="basis-full" />
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="mt-2 h-auto max-w-full fill-none rtl:-scale-x-100" style={{ width: `${width / 16}rem` }} strokeWidth={DOT} strokeLinecap="round">
      <g className="stroke-dot"><Dots n={total} /></g>
      {open > 0 && <g className="map-light stroke-brand"><Dots n={open} /></g>}
    </svg>
  </>;
}
