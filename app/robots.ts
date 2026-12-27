import type { MetadataRoute } from "next";
// Private account app, no public indexable content. Meta noindex is the indexing directive;
// allow crawling assets so crawlers can read it. No fake production sitemap.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/"] } };
}
