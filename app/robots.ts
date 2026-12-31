import type { MetadataRoute } from "next";

const SITE_URL = "https://www.thriftly.xyz";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Keep crawlers out of the JSON API; the indexable content is in the pages.
      disallow: "/api/",
    },
    // One list of files by kind of page, and one plain list of every page.
    sitemap: [`${SITE_URL}/sitemap-index.xml`, `${SITE_URL}/sitemap.txt`],
    host: SITE_URL,
  };
}
