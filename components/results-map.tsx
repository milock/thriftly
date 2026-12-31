"use client";

import type { MouseEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AreaMap } from "@/components/dot-map";
import { StorePeek } from "@/components/store-peek";
import { formatCount, formatDistance } from "@/lib/format";
import { hasNeighborhoodBaseline } from "@/lib/scoring";
import { storeLabel } from "@/lib/store-link";
import { distinctPlaces } from "@/lib/store-names";
import type { LatLng, ScoredStore } from "@/lib/types";

/** Past this many the numbers would cover each other, so the rest of the list shows as dots. */
const NUMBERED = 60;

/** The results on our own map, numbered like the list and drawn from their coordinates, for when Google's cannot load. */
export function ResultsMap({ center, place, stores, selectedId, onSelect }: {
  center: LatLng;
  place: string | null;
  stores: ScoredStore[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("ui");
  const locale = useLocale();
  if (!stores.length) return null;
  const selected = stores.find(store => store.id === selectedId);
  const numbered = stores.slice(0, NUMBERED);
  if (selected && !numbered.includes(selected)) numbered.push(selected);
  const others = stores.filter(store => !numbered.includes(store));

  // Links, so that each marker takes focus and says what it is. They select instead of leaving.
  const pick = (event: MouseEvent) => {
    const id = (event.target as Element).closest("[data-map-marker]")?.getAttribute("data-map-marker");
    if (!id) return;
    event.preventDefault();
    onSelect(id);
  };
  return (
    <div className="mx-auto w-full max-w-[min(48rem,max(20rem,100dvh-12rem))]" dir={locale === "ar" ? "rtl" : "ltr"}>
      {/* Its markers stack among themselves, never over the store below. */}
      <div onClick={pick} className="isolate">
        <AreaMap
          label={place ? t("resultsNear", { count: stores.length, place }) : t("results", { count: stores.length })}
          center={center}
          aspect={1}
          activeId={selectedId ?? undefined}
          stores={others}
          markers={numbered.map(store => {
            const scored = hasNeighborhoodBaseline(store.score), number = stores.indexOf(store) + 1;
            return {
              id: store.id,
              location: store.location,
              number,
              href: `#store-${store.id}`,
              hours: store.openingHours,
              timezone: store.timezone,
              label: [`${formatCount(number, locale)}. ${storeLabel(store)}`, store.street, formatDistance(store.distanceMiles, locale), scored ? t("scoreAria", { score: Math.round(store.score.total) }) : t("notScored")].filter(Boolean).join(", "),
            };
          })}
        />
      </div>
      {/* Beside the map the list already shows it. */}
      {selected && <div data-map-peek className="surface-raised sticky bottom-0 mt-3 p-3.5 lg:hidden [@media(max-height:600px)]:py-2.5"><StorePeek store={selected} place={distinctPlaces(stores).get(selected.id)} /></div>}
    </div>
  );
}
