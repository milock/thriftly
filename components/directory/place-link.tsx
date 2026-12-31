"use client";

import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import { placeHref, type Place } from "./places";

/** A place and its number of stores. The whole row is the link; its name is only the place, with `state` where a list crosses states. */
export function PlaceRow({ place, code, hub, state, className }: { place: Place; code: string; hub: string; state?: boolean; className?: string }) {
  const locale = useLocale();
  const { href, store } = placeHref(place, code, hub);
  const link = "after:absolute after:inset-0 group-hover:underline underline-offset-4";
  const name = <bdi>{state ? `${place[0]}, ${code}` : place[0]}</bdi>;
  return (
    <div className={cn("group relative flex min-h-11 items-center justify-between gap-3 py-1.5 sm:pointer-fine:min-h-10", className)}>
      {store ? <a href={href} className={link}>{name}</a>
        // A search has no page of its own, so there is nothing for a crawler to follow.
        : <Link href={href} prefetch={false} rel={place[2] ? "nofollow" : undefined} className={link}>{name}</Link>}
      <span className="tabular type-support shrink-0 text-muted-foreground">{formatCount(place[1], locale)}</span>
    </div>
  );
}
