"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Slider } from "@/components/ui/slider";
import { BRANDS } from "@/lib/brands";
import type { Filters } from "@/lib/filters";
import { formatCount, formatDistance } from "@/lib/format";
import { DEPARTMENTS } from "@/lib/store-evidence";

const toNum = (v: number | readonly number[]): number => (Array.isArray(v) ? v[0] : (v as number));

// A quadratic scale gives fine control close in (0.5 to 10 mi) and still reaches 100 mi.
// The thumb moves freely; the search runs when it is let go.
const pctToMiles = (p: number) => 0.5 + 99.5 * Math.max(0, Math.min(1, p / 100)) ** 2;
const milesToPct = (m: number) => Math.sqrt(Math.max(0, (m - 0.5) / 99.5)) * 100;
const snapMiles = (m: number) => m < 10 ? Math.round(m * 2) / 2 : Math.round(m);

const LEGEND = "text-[0.9375rem] font-semibold";

function Check({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[0.9375rem] leading-snug">
    <input type="checkbox" className="size-[1.125rem] shrink-0 accent-primary" checked={checked} onChange={e => onChange(e.target.checked)} />{children}
  </label>;
}

/** The filters that are not needed on every visit. "Open now" and "Local shops" stay in view beside the button that opens this. */
export function FilterPanel({ filters, onChange, departments }: {
  filters: Filters;
  onChange: (next: Filters) => void;
  /** Some store here lists what it carries, so filtering by it can find something. */
  departments: boolean;
}) {
  const t = useTranslations("ui");
  const locale = useLocale();
  const d = useTranslations("directory");
  const l = useTranslations("listing");
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const [radiusPct, setRadiusPct] = useState(() => milesToPct(filters.radiusMiles));
  const [previousRadius, setPreviousRadius] = useState(filters.radiusMiles);
  if (previousRadius !== filters.radiusMiles) {
    setPreviousRadius(filters.radiusMiles);
    setRadiusPct(milesToPct(filters.radiusMiles));
  }
  const draftMiles = snapMiles(pctToMiles(radiusPct));

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className={LEGEND}>{t("radius")}</span>
          <span className="tabular text-[0.9375rem]">{formatDistance(draftMiles, locale)}</span>
        </div>
        <Slider min={0} max={100} step={0.5} value={[radiusPct]} onValueChange={v => setRadiusPct(toNum(v))} onValueCommitted={v => set({ radiusMiles: snapMiles(pctToMiles(toNum(v))) })} aria-label={t("radius")} aria-valuetext={formatDistance(draftMiles, locale)} />
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <span className={LEGEND}>{t("minScore")}</span>
          <span className="tabular text-[0.9375rem]">{formatCount(filters.minScore, locale)}</span>
        </div>
        <Slider min={0} max={100} step={1} value={[filters.minScore]} onValueChange={v => set({ minScore: toNum(v) })} aria-label={t("minScore")} />
      </div>
      <fieldset>
        <legend className={LEGEND}>{d("brands")}</legend>
        <p className="mt-0.5 text-sm text-muted-foreground">{d("chooseBrands")}</p>
        <div className="mt-1 grid gap-x-4 min-[360px]:grid-cols-2">
          {[...BRANDS.map(({ id, name }) => ({ id, name: name as string })), { id: "independent" as const, name: d("independentStores") }].map(({ id, name }) =>
            <Check key={id} checked={filters.brandIds.includes(id)} onChange={on => set({ brandIds: on ? [...filters.brandIds, id] : filters.brandIds.filter(other => other !== id) })}>{name}</Check>)}
        </div>
      </fieldset>
      {(departments || filters.departments.length > 0) && <fieldset>
        <legend className={LEGEND}>{l("shoppingFor")}</legend>
        <p className="mt-0.5 text-sm text-muted-foreground">{l("matchAny")} {l("departmentNote")}</p>
        <div className="mt-1 grid grid-cols-2 gap-x-4">
          {DEPARTMENTS.map(id => <Check key={id} checked={filters.departments.includes(id)} onChange={on => set({ departments: on ? [...filters.departments, id] : filters.departments.filter(other => other !== id) })}>{l(id)}</Check>)}
        </div>
      </fieldset>}
    </div>
  );
}
