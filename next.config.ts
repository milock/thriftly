import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { PHOTO_HOST } from "./lib/store-photo";

const isDev = process.env.NODE_ENV !== "production";
// Google's own list for Analytics without ad features. Allowed only when it is switched on.
const analytics = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ? {
  script: " https://www.googletagmanager.com",
  img: " https://www.googletagmanager.com https://*.google-analytics.com",
  connect: " https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com",
} : { script: "", img: "", connect: "" };

const ContentSecurityPolicy = [
  "default-src 'self'",
  // 'unsafe-eval' is needed only by the dev HMR runtime; production stays strict.
  `script-src 'self' 'unsafe-inline' https://maps.googleapis.com https://maps.gstatic.com${analytics.script}${isDev ? " 'unsafe-eval'" : ""}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  `img-src 'self' data: blob: ${PHOTO_HOST} https://maps.gstatic.com https://maps.googleapis.com https://maps.google.com https://khms0.googleapis.com https://khms1.googleapis.com https://mt0.googleapis.com https://mt1.googleapis.com https://streetviewpixels-pa.googleapis.com${analytics.img}`,
  "font-src 'self' data: https://fonts.gstatic.com",
  // Geocoding runs in the browser (the user's own IP) against the OSM geocoders —
  // the server's datacenter IP gets rate-limited/blocked, so client-side is the
  // only path that works everywhere. These two origins must be reachable.
  // Ratings are server-fetched; only the Google Maps renderer connects directly.
  `connect-src 'self' https://photon.komoot.io https://nominatim.openstreetmap.org https://maps.googleapis.com https://maps.gstatic.com https://maps.google.com https://khms0.googleapis.com https://khms1.googleapis.com https://mt0.googleapis.com https://mt1.googleapis.com${analytics.connect}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: ContentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "geolocation=(self), camera=(), microphone=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const nextConfig: NextConfig = {
  // Render metadata (canonical, hreflang) in the initial <head> for every
  // client instead of streaming it in a Suspense boundary. A streamed boundary
  // hydrates after the page shell, and a client navigation in that gap left the
  // old page's canonical tag behind in Safari.
  htmlLimitedBots: /.*/,
  experimental: {globalNotFound: true},
  // The store database is read from disk on first use. Only a store's own page needs the details.
  outputFileTracingIncludes: {
    "/*": ["./data/site/stores.json"],
    "/[locale]/stores/[slug]": ["./data/site/details/*.json"],
    "/md/stores/[slug]": ["./data/site/details/*.json"],
  },
  // What the stores are made from is read only while building.
  outputFileTracingExcludes: {"/*": ["./.cache/**", "./data/*-us.json", "./data/provenance/**", "./data/tract-centroids/**"]},
  async rewrites() {
    // Every store page has a Markdown copy at the same address plus ".md".
    return [
      {source: "/stores/:slug([a-z0-9-]+)\\.md", destination: "/md/stores/:slug"},
    ];
  },
  async redirects() {
    // Preview pictures in links shared before December 31, 2026.
    const locale = ":locale(en|es|zh-Hans|zh-Hant|tl|vi|ar)", image = ":image(opengraph-image|twitter-image)/:id*";
    return [
      { source: `/${locale}/goodwill/:slug([a-z0-9-]+)/${image}`, destination: "/og/:locale/goodwill/:slug.png", permanent: true },
      { source: `/${locale}/${image}`, destination: "/og/:locale.png", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
    ];
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
