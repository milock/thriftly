"use client";

import { useLocale } from "next-intl";
import type { ScoredStore } from "@/lib/types";
import { storeHref, storeLabel } from "@/lib/store-link";
import { cn } from "@/lib/utils";

/**
 * A store's name, linked to its page when it has one. The anchor is a plain one: a document
 * load is what applies the store page's security policy (lib/store-link.ts). With `place`,
 * the street or town carries the weight, because the name alone says nothing. Its parent is
 * `relative`: to a finger the link is 44px tall.
 */
export function StoreTitle({ store, place, className }: { store: ScoredStore; place?: string | null; className?: string }) {
  const locale = useLocale();
  const href = storeHref(store, locale);
  const name = <><bdi className={cn(place && "font-normal")}>{storeLabel(store)}</bdi>{place && <> <bdi>{place}</bdi></>}</>;
  if (!href) return <span className={className}>{name}</span>;
  return <a data-store-page href={href} className={cn("rounded-sm underline decoration-border underline-offset-4 [@media(hover:hover)]:hover:decoration-current active:decoration-current", className)}>{name}<span aria-hidden className="absolute inset-x-0 -inset-y-[0.6875rem] lg:pointer-fine:hidden" /></a>;
}
