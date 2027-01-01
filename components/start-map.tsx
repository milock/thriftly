"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CountryLight, type LightCity } from "@/components/dot-map/country-light";
import { CountryFrame } from "@/components/dot-map/country-frame";
import { LiveDots } from "@/components/dot-map/live-dots";
import { DotsKey } from "@/components/dot-map/map-key";
import { COUNTRY, type HoursGroups } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";

/**
 * Every store we list, beside the places to start from. The dots load after the page, because
 * most visits skip this panel. Their room is held, and without them nothing is missing.
 */
export function StartMap() {
  const t = useTranslations("ui");
  const locale = useLocale();
  const [dots, setDots] = useState<HoursGroups & { light: { d: string; levels: string }; cities: LightCity[] } | null>(null);
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/country", { signal: request.signal }).then(response => response.ok ? response.json() : null).then(setDots).catch(() => {});
    return () => request.abort();
  }, []);
  const n = dots ? dots.groups.reduce((sum, group) => sum + group.count, dots.unknown.count) : 0;
  return (
    <div className="@container">
      <div style={{ aspectRatio: `${COUNTRY.width} / ${COUNTRY.height}` }}>
        {dots && <div className="relative animate-in fade-in-0 duration-slow ease-out"><CountryFrame label={t("startMap", { n, count: formatCount(n, locale) })}><LiveDots dots={dots} /></CountryFrame><CountryLight {...dots.light} cities={dots.cities} /></div>}
      </div>
      {dots && <figure><DotsKey dots={dots} /></figure>}
    </div>
  );
}
