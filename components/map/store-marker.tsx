"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { shownScore } from "@/lib/score-view";
import { storeLabel } from "@/lib/store-link";
import { storeOpenNow } from "@/lib/store-status";
import type { ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MARKER, type Placed } from "./view";

export type Look = "open" | "rest" | "selected";

/**
 * How a store looks, on the map, in its key and beside its name. Full means open, an
 * outline means closed or not known, a square is a local shop. None of it rests on color.
 */
export function markerLook(look: Look, local: boolean) {
  return cn(
    "flex items-center justify-center border-[1.5px] font-semibold leading-none tabular-nums",
    local ? "rounded-[7px]" : "rounded-full",
    look === "selected" ? "border-foreground bg-foreground text-background" : look === "open" ? "border-brand bg-brand text-brand-foreground" : "border-foreground/65 bg-card text-foreground",
  );
}

/** The mark on its own, to lead a store's name. */
export function StoreMark({ look, local, children, className }: { look: Look; local: boolean; children?: React.ReactNode; className?: string }) {
  return <span aria-hidden className={cn(markerLook(look, local), "shrink-0", className)}>{children}</span>;
}

const stem = "absolute bottom-1/2 left-1/2 h-[20px] origin-bottom -translate-x-1/2 rounded-full transition-[scale,opacity] duration-base ease-out";

export function StoreMarker({ store, number, placed, local, now, selected, expanded, onPick }: {
  store: ScoredStore; number: number; placed: Placed; local: boolean; now: Date | null; selected: boolean; expanded: boolean; onPick: (button: HTMLButtonElement) => void;
}) {
  const t = useTranslations("ui");
  const directory = useTranslations("directory");
  const thrift = useTranslations("thrift");
  const locale = useLocale();
  const open = now && storeOpenNow(store, now);
  const score = shownScore(store.score);
  const numbered = placed.numbered || selected;
  const label = [
    `${formatCount(number, locale)}. ${storeLabel(store)}`,
    [store.street, store.neighborhood || store.locality].filter(Boolean).join(", "),
    local && directory("mapLocal"),
    open === null ? !store.openingHours && t("hoursNotListed") : t(open ? "open" : "closedNow"),
    score !== null && thrift("aria", { score }),
  ].filter(Boolean).join(". ").replace(/\.\. /g, ". ");
  return (
    <button
      type="button"
      data-map-marker={store.id}
      data-look={selected ? "selected" : open ? "open" : "rest"}
      data-numbered={numbered || undefined}
      aria-label={label}
      aria-pressed={selected}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      onClick={event => onPick(event.currentTarget)}
      className="gw-pin group/pin absolute grid -translate-1/2 touch-none place-items-center rounded-full outline-offset-0"
      style={{ width: placed.hit, height: placed.hit }}
    >
      {/* The point of the pin, which marks the spot once the marker has lifted off it. This is its edge. */}
      <span aria-hidden className={cn(stem, "-mb-[1.5px] w-[6px] bg-card", selected ? "opacity-100" : "scale-y-0 opacity-0")} />
      <span
        aria-hidden
        className={cn(
          markerLook(selected ? "selected" : open ? "open" : "rest", local),
          "relative text-[13px] shadow-[0_0_0_1.5px_var(--card)] transition-[translate,scale,background-color,border-color] duration-base ease-out",
          selected ? "-translate-y-[32px] scale-125" : numbered ? "group-active/pin:scale-95 hover:scale-110" : "scale-[0.46] border-[3px] hover:scale-60",
        )}
        style={{ width: MARKER, height: MARKER }}
      >
        <span className={cn("transition-opacity duration-fast", !numbered && "opacity-0")}>{formatCount(number, locale)}</span>
      </span>
      {/* Its core goes over the marker, so the two join. */}
      <span aria-hidden className={cn(stem, "w-[3px] bg-foreground", selected ? "opacity-100" : "scale-y-0 opacity-0")} />
    </button>
  );
}
