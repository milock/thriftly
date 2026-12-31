"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";
import { linkEvent, pageKind } from "@/lib/engagement";

/**
 * Counts the taps that show a visit was useful: directions, calls, reviews, the map
 * and store websites. One listener covers every page, including cards that stop
 * click propagation. Only the event name and the kind of page are sent.
 */
export function EngagementEvents() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const name = linkEvent(link.href, window.location.origin)
        ?? (link.hasAttribute("data-store-website") ? "Store website" : link.hasAttribute("data-store-reviews") ? "Reviews" : null);
      if (name) track(name, { page: pageKind(window.location.pathname) });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
