"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { scoreColor, scoreInk } from "@/lib/score-color";
import { shownScore } from "@/lib/score-view";
import { storeLabel } from "@/lib/store-link";
import { storeOpenNow } from "@/lib/store-status";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Placed } from "./view";

/** A small pin in the color of the store's Thrift score. */
const pinColor = (score: number | null) => score === null ? "var(--dot)" : scoreColor(score);

const stem = "absolute bottom-1/2 left-1/2 h-[20px] origin-bottom -translate-x-1/2 rounded-full transition-[scale,opacity] duration-base ease-out";

export function StoreMarker({ store, placed, local, now, selected, expanded, onPick }: {
  store: ScoredStore; placed: Placed; local: boolean; now: Date | null; selected: boolean; expanded: boolean; onPick: (button: HTMLButtonElement) => void;
}) {
  const t = useTranslations("ui");
  const directory = useTranslations("directory");
  const thrift = useTranslations("thrift");
  const locale = useLocale();
  const open = now && storeOpenNow(store, now);
  const score = shownScore(store.score);
  const label = [
    storeLabel(store),
    [store.street, store.neighborhood || store.locality].filter(Boolean).join(", "),
    local && directory("mapLocal"),
    open === null ? !store.openingHours && t("hoursNotListed") : t(open ? "open" : "closedNow"),
    score !== null && thrift("aria", { score }),
  ].filter(Boolean).join(". ").replace(/\.\. /g, ". ");
  return (
    <button
      type="button"
      data-map-marker={store.id}
      aria-label={label}
      aria-pressed={selected}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      onClick={event => onPick(event.currentTarget)}
      className="gw-pin group/pin absolute grid -translate-1/2 touch-none place-items-center rounded-full outline-offset-0"
      style={{ width: placed.hit, height: placed.hit }}
    >
      {/* The point of the pin, which marks the spot once it has grown. This is its edge. */}
      <span aria-hidden className={cn(stem, "-mb-[1.5px] w-[6px] bg-card", selected ? "opacity-100" : "scale-y-0 opacity-0")} />
      <span
        aria-hidden
        className={cn("relative grid size-8 place-items-center rounded-full text-[13px] leading-none font-semibold tabular-nums transition-[translate,scale] duration-base ease-out", selected ? "-translate-y-[34px] shadow-[0_0_0_2px_var(--card)]" : "scale-[0.41] shadow-[0_0_0_4px_var(--card)] group-hover/pin:scale-[0.52]")}
        style={{ backgroundColor: pinColor(score), color: score === null ? "var(--card)" : scoreInk(score) }}
      >
        <span className={cn("transition-opacity duration-fast", !selected && "opacity-0")}>{score === null ? "–" : formatCount(score, locale)}</span>
      </span>
      {/* Its core goes over the pin, so the two join. */}
      <span aria-hidden className={cn(stem, "w-[3px]", selected ? "opacity-100" : "scale-y-0 opacity-0")} style={{ backgroundColor: pinColor(score) }} />
    </button>
  );
}
