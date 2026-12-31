"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { StoreCard } from "@/components/store-card";
import { Button } from "@/components/ui/button";
import { formatWholeMiles } from "@/lib/format";
import { distinctPlaces } from "@/lib/store-names";
import type { NearestHint, ScoredStore } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  stores: ScoredStore[];
  loading: boolean;
  error: string | null;
  /** The results answer a search made on this page, so they may arrive with a fade. */
  arriving?: boolean;
  /** Rows opened from here on fade in. The ones that Back opened again are simply there. */
  fadeOpened?: boolean;
  selectedId: string | null;
  openIds: readonly string[];
  isLocal: (store: ScoredStore) => boolean;
  onPick: (id: string) => void;
  onToggle: (id: string) => void;
  /** The closest store when none are in range, so we can offer to jump to it. */
  nearest?: NearestHint | null;
  /** Widen the search to the nearest store, or move it there when that is too far. */
  onExpand: () => void;
  onReset: () => void;
  onRetry: () => void;
  /** There are stores here, but the filters hide them all. */
  filteredOut?: boolean;
  /** Why a filter that is on cannot find anything today. */
  filterNote?: string | null;
}

/** The shape of three facts and two controls, at the height of a closed row. */
function RowSkeleton() {
  return (
    <li className="space-y-2.5 px-4 py-4 sm:px-5">
      <div className="h-4 w-3/5 rounded bg-track" />
      <div className="h-3.5 w-2/5 rounded bg-muted" />
      <div className="h-3.5 w-4/5 rounded bg-muted" />
      <div className="flex justify-between pt-2"><div className="h-3.5 w-2/5 rounded bg-muted" /><div className="h-7 w-24 rounded-lg bg-muted" /></div>
    </li>
  );
}

function Message({ title, children, action, role }: { title?: string; children?: ReactNode; action?: ReactNode; role?: "alert" }) {
  return (
    <div role={role} className="px-4 py-10 sm:px-5">
      {title && <p className="type-row">{title}</p>}
      {children && <div className="mt-1.5 max-w-prose first:mt-0 space-y-1.5 text-[0.9375rem] leading-normal text-muted-foreground">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StoreList({ stores, loading, error, arriving, fadeOpened, selectedId, openIds, isLocal, onPick, onToggle, nearest, onExpand, onReset, onRetry, filteredOut, filterNote }: Props) {
  const t = useTranslations("ui");
  const locale = useLocale();
  if (loading) return <ul aria-hidden className="divide-y motion-safe:animate-pulse">{[0, 1, 2, 3, 4, 5].map(i => <RowSkeleton key={i} />)}</ul>;
  // The result line above says that the stores did not load.
  if (error) return <Message role="alert" action={<Button onClick={onRetry}>{t("retry")}</Button>}><p>{t("loadRetry")}</p></Message>;
  if (!stores.length) {
    if (filteredOut) return <Message title={t("filteredEmpty")} action={<Button onClick={onReset}>{t("resetFilters")}</Button>}><p>{filterNote ?? t("filteredHelp")}</p></Message>;
    if (nearest) {
      const miles = Math.ceil(nearest.distanceMiles);
      const town = [nearest.locality, nearest.region].filter(Boolean).join(", ");
      // Kept apart from the words around it, so that it reads in its own direction in Arabic.
      const place = town && `\u2068${town}\u2069`;
      // 100 miles is the widest search there is. Past that, the search moves to the store.
      return <Message title={t("noStores")} action={(miles <= 100 || place) && <Button onClick={onExpand}>{miles <= 100 ? t("within", { distance: formatWholeMiles(miles, locale) }) : t("searchNearPlace", { place })}</Button>}><p>{t("nearest", { distance: formatWholeMiles(nearest.distanceMiles, locale), place })}</p></Message>;
    }
    return <Message title={t("noStores")}><p>{t("widen")}</p></Message>;
  }
  return <Rows {...{ stores, arriving, fadeOpened, selectedId, openIds, isLocal, onPick, onToggle }} />;
}

/** Rows at first, and with each press of the button. */
const BATCH = 50;

function Rows({ stores, arriving, fadeOpened, selectedId, openIds, isLocal, onPick, onToggle }: Pick<Props, "stores" | "arriving" | "fadeOpened" | "selectedId" | "openIds" | "isLocal" | "onPick" | "onToggle">) {
  const t = useTranslations("ui");
  const thrift = useTranslations("thrift");
  const [more, setMore] = useState(BATCH);
  // A store chosen on the map, or open when Back brought the list, has its row however far down.
  const needed = stores.reduce((last, store, i) => store.id === selectedId || openIds.includes(store.id) ? i + 1 : last, 0);
  const shown = stores.slice(0, Math.max(more, needed));
  const places = distinctPlaces(stores);
  const region = new Set(stores.map(store => store.region)).size > 1;
  return (
    <>
    <h2 className="sr-only">{t("storesHeading")}</h2>
    <ul className={cn("divide-y", arriving && "animate-in fade-in-0 duration-base ease-out")}>
      {shown.map((store, i) => (
        <li key={store.id}>
          <StoreCard store={store} number={i + 1} fade={fadeOpened} place={places.get(store.id)} region={region} local={isLocal(store)} selected={store.id === selectedId} open={openIds.includes(store.id)} onPick={() => onPick(store.id)} onToggle={() => onToggle(store.id)} />
        </li>
      ))}
    </ul>
    {shown.length < stores.length && <div className="border-t px-4 py-4 sm:px-5"><Button variant="outline" className="w-full" onClick={() => setMore(shown.length + BATCH)}>{thrift("more")}</Button></div>}
    </>
  );
}
