import type { MetadataRoute } from "next";
import { siteHref } from "@shared/site";
import { SITE_PAGES } from "./site-pages";

/** Prerendered at build time, like the pages: nothing here depends on the request. */
export const dynamic = "force-static";

/** The pages in `SITE_PAGES`, each dated by the last change to its own text (not by the build). */
export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_PAGES.map((p) => ({ url: siteHref(p.path), lastModified: p.updated, changeFrequency: p.changeFrequency, priority: p.priority }));
}
