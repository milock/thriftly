"use client";

import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatCount } from "@/lib/format";
import { placeHref, type Place } from "./places";

/** A place and its number of stores. The link's name is only the place, with `state` where a list crosses states. */
export function PlaceRow({ place, code, hub, state }: { place: Place; code: string; hub: string; state?: boolean }) {
  const locale = useLocale();
  const { href, store } = placeHref(place, code, hub);
  const name = <bdi>{state ? `${place[0]}, ${code}` : place[0]}</bdi>;
  return (
    <li>
      {store ? <a href={href}>{name}</a>
        // A search has no page of its own, so there is nothing for a crawler to follow.
        : <Link href={href} prefetch={false} rel={place[2] ? "nofollow" : undefined}>{name}</Link>}
      <span>{formatCount(place[1], locale)}</span>
    </li>
  );
}
