"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { GA_ID, gtag, NO_COOKIE_REGIONS, safeReferrer, safeUrl } from "@/lib/google-analytics";

/**
 * Google Analytics without ad features. Page views are sent by hand with a cleaned address,
 * because a search address holds the visitor's place. In the Google Analytics stream,
 * "Page changes based on browser history events" must be off, or views count twice.
 */
export function GoogleAnalytics() {
  const pathname = usePathname();
  const seen = useRef<{ path: string; url: string } | null>(null);
  useEffect(() => {
    if (!GA_ID || seen.current?.path === pathname) return;
    const first = !seen.current;
    // The search page rewrites its own address on load, so take campaign tags from the one that was opened.
    const url = safeUrl((first && performance.getEntriesByType("navigation")[0]?.name) || window.location.href);
    const page = { page_location: url, page_referrer: seen.current?.url ?? safeReferrer(document.referrer, window.location.origin) };
    seen.current = { path: pathname, url };
    if (first) {
      // Google needs the consent defaults before anything else.
      const ads = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
      gtag("consent", "default", { ...ads, analytics_storage: "denied", region: NO_COOKIE_REGIONS });
      gtag("consent", "default", { ...ads, analytics_storage: "granted" });
    }
    // Later events on this page, such as taps, use the cleaned address too.
    gtag("set", page);
    if (first) {
      gtag("js", new Date());
      gtag("config", GA_ID, { ...page, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
      document.head.append(script);
    }
    // Next.js sets the new title a moment after the address changes.
    window.setTimeout(() => gtag("event", "page_view", { ...page, page_title: document.title }), first ? 0 : 500);
  }, [pathname]);
  return null;
}
