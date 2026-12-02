import type { MetadataRoute } from "next";
import { siteHref } from "@shared/site";

/** Prerendered at build time, like the pages: nothing here depends on the request. */
export const dynamic = "force-static";

/**
 * The pages worth indexing: the two views, and the plain-text price, comparison and guide pages. Left out on purpose:
 * `/video`, which is the same view as `/` and canonicals to it, and `/favorites` and `/settings` — all views onto a library that lives
 * in the visitor's own browser, so to a crawler they are empty and interchangeable. Those carry `noindex`.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    { url: siteHref("/"), lastModified, changeFrequency: "weekly", priority: 1 },
    { url: siteHref("/image"), lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: siteHref("/pay-per-clip"), lastModified, changeFrequency: "weekly", priority: 0.7 },
    // The guides: their model lists and prices are the build's.
    ...["/openrouter", "/fal", "/video-editing", "/motion-control"].map((path) => ({ url: siteHref(path), lastModified, changeFrequency: "weekly" as const, priority: 0.6 })),
    // A hand-written comparison: dated by its content (Higgsfield's pricing as read), not by the build.
    { url: siteHref("/higgsfield-alternative"), lastModified: new Date("2026-12-02"), changeFrequency: "monthly", priority: 0.7 },
  ];
}
