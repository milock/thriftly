import type { CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AreaMarkers } from "@/components/dot-map/area-markers";
import { AreaNames } from "@/components/dot-map/area-names";
import { MarkersKey } from "@/components/dot-map/map-key";
import { localizedPath } from "@/i18n/routing";
import { cityCentroid } from "@/lib/city-data";
import { dotPath, fitFrame, LAYOUTS, naturalAspect, placeMarkers, placeNames, type NameSpot, type Point } from "@/lib/dot-map";
import { formatCount } from "@/lib/format";
import { storeHref } from "@/lib/store-link";
import type { ScoredStore } from "@/lib/types";
import { apart, cityRank, hubCities, hubStores, milesAcross, townName } from "./data";

/** Two stores a mile apart say nothing about where they are, so the picture always covers a region. */
const MILES_ACROSS = 170;
const within = ([x, y]: Point) => x > 1 && x < 99 && y > 1 && y < 99;

/**
 * A state with a handful of stores: each one numbered to match the list beside the map. Every
 * other listed store around them is pale ground, as on the brand maps, and the cities people
 * know are named, so two markers still say where in the country they are.
 */
export function SmallStateMap({ hub, code, stores, label }: { hub: string; code: string; stores: readonly ScoredStore[]; label: string }) {
  const t = useTranslations("directory");
  const locale = useLocale();
  const own = stores.map(store => store.location), aspect = Math.min(1.6, naturalAspect(own));
  const { place } = fitFrame(own, { aspect, padding: 0.12, minMiles: MILES_ACROSS * (1 - 0.24) });
  const width = 1000, height = Math.round(width / aspect);
  const at = own.map(place);
  const cells = new Map<string, Point>();
  for (const store of hubStores("thrift-stores")) {
    const spot = place(store.location);
    // Under a marker it would not be seen.
    if (within(spot) && !stores.includes(store) && at.every(([x, y]) => Math.hypot(x - spot[0], (y - spot[1]) / aspect) > 2.6)) cells.set(spot.map(v => Math.round(v * 1.2)).join(), spot);
  }
  const ground = [...cells.values()];

  // The towns the stores are in, largest city first, then a few well-known cities across the state line.
  const inFrame = hubCities(hub).filter(({ city }) => within(place(cityCentroid(city.slug)!)));
  const pages = new Map(hubCities(hub).filter(({ city }) => city.state === code).map(place => [place.city.city, place]));
  const towns = [...new Set(stores.map(store => townName(store.locality, code)))].filter(Boolean)
    .sort((a, b) => (pages.has(a) ? cityRank(pages.get(a)!) : 99) - (pages.has(b) ? cityRank(pages.get(b)!) : 99))
    .map(town => {
      const spots = at.filter((_, i) => townName(stores[i].locality, code) === town);
      return { name: town, at: [0, 1].map(axis => spots.reduce((sum, spot) => sum + spot[axis], 0) / spots.length) as Point, page: pages.get(town), count: spots.length };
    });
  const around = apart(inFrame.filter(({ city }) => city.state !== code).sort((a, b) => cityRank(a) - cityRank(b) || b.stores.length - a.stores.length), Math.max(30, milesAcross(own) * 0.35))
    .map(page => ({ name: page.city.city, at: place(cityCentroid(page.city.slug)!), page, count: page.stores.length }));
  const named = [...towns, ...around];
  const [narrow, wide] = [LAYOUTS.narrow, LAYOUTS.wide].map(px => {
    const placed = placeMarkers(at, px, aspect);
    const pins = placed.map(({ x, y }): Point => [x, y]);
    const spots = placeNames([...named.map(({ at }) => at), ...pins], named.map(({ name }) => name), px, aspect, [...ground, ...pins]).slice(0, named.length);
    // Markers step aside for each other, so a town's name can end up as close to another town's marker. Then it
    // goes, and so does a city's name that touches any marker, because none of them is in that city.
    const clear = ({ name, at: [x, y] }: typeof named[0], { dx, dy, gap }: NameSpot, own: boolean) => {
      const half = [name.length * 3.4 + 1, 9], center = [x / 100 * px + dx * (gap + half[0]), y / 100 * px / aspect + dy * (gap + half[1])];
      const away = (mine: boolean) => Math.min(...pins.flatMap(([x, y], i) => (townName(stores[i].locality, code) === name) === mine
        ? [Math.hypot(Math.max(0, Math.abs(x / 100 * px - center[0]) - half[0]), Math.max(0, Math.abs(y / 100 * px / aspect - center[1]) - half[1]))] : []));
      return own ? away(true) * 1.4 < away(false) : away(false) > 24;
    };
    return { placed, spots: spots.map((spot, i) => spot && clear(named[i], spot, i < towns.length) ? spot : undefined) };
  });
  const names = named.map(({ name, at, page, count }, i) => ({
    id: page?.city.slug ?? name, name, at, spots: [narrow.spots[i], wide.spots[i]],
    label: t("cityOnMap", { city: name, n: page?.stores.length ?? count, count: formatCount(page?.stores.length ?? count, locale) }),
    href: page && localizedPath(`/${hub}/${page.city.slug}`, locale),
  }));
  const markers = stores.map((store, i) => ({
    id: store.id, number: i + 1, label: `${formatCount(i + 1, locale)}. ${store.name}, ${[store.street, store.locality].filter(Boolean).join(", ")}`,
    href: storeHref(store, locale) ?? undefined, hours: store.openingHours, timezone: store.timezone, at: [narrow.placed[i], wide.placed[i]] as [typeof narrow.placed[0], typeof wide.placed[0]],
  }));
  return (
    <figure className="@container">
      <div role="group" aria-label={label} className="surface relative overflow-hidden text-muted-foreground" style={{ aspectRatio: aspect }}>
        <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="absolute inset-0 size-full">
          <g className="map-dots map-dots-near" style={{ "--dot-size": "1cqi" } as CSSProperties}><path className="stroke-foreground/25" d={dotPath(ground.map(([x, y]): Point => [x / 100 * width, y / 100 * height]))} /></g>
        </svg>
        <AreaNames names={names} />
        {/* Pointing at a row in the list fills its number here, as it does in the row. */}
        <div className="contents [&_[data-linked]]:z-10 [&_[data-linked]]:border-foreground [&_[data-linked]]:bg-foreground [&_[data-linked]]:text-background"><AreaMarkers markers={markers} /></div>
      </div>
      <MarkersKey markers={markers} />
      {ground.length > 0 && <p className="type-support text-muted-foreground">{t("mapOthers")}</p>}
    </figure>
  );
}
