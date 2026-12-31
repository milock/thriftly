"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { gtag, openedUrl, safeReferrer, safeUrl, startGoogle } from "@/lib/google-analytics";

/**
 * Sends page views by hand with a cleaned address, because a search address holds the
 * visitor's place. In the Google Analytics stream, "Page changes based on browser history
 * events" must be off, or views count twice.
 */
export function GoogleAnalytics() {
  const pathname = usePathname();
  const seen = useRef<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (seen.current?.path === pathname || !startGoogle()) return;
    const last = seen.current;
    const url = safeUrl(last ? window.location.href : openedUrl());
    const page = { page_location: url, page_referrer: last?.url ?? safeReferrer(document.referrer, window.location.origin) };
    seen.current = { path: pathname, url };
    // Later events on this page, such as taps, use the cleaned address too.
    if (last) gtag("set", page);
    // Next.js sets the new title a moment after the address changes.
    window.setTimeout(() => gtag("event", "page_view", { ...page, page_title: document.title }), last ? 500 : 0);
  }, [pathname]);
  return null;
}
