import type { MetadataRoute } from "next";
import { siteHref } from "@shared/site";

/** Prerendered at build time, like the pages: nothing here depends on the request. */
export const dynamic = "force-static";

/**
 * robots.txt, prerendered by `next build`. Where an allow and a disallow both match, the longer rule wins.
 *
 * `/_next/` is the build's own output. Its stylesheets and fonts are allowed back, by file type because the folder
 * differs between hosts (`/_next/static/media/` here, `/_next/static/immutable/media/` on Vercel): a crawler that
 * renders a page without them sees unstyled text. The scripts stay blocked for now: with them, `/` and `/image` render
 * for a crawler as for a first-time visitor, under the welcome dialog and with an empty feed's heading as their only h1.
 *
 * `/*.txt$` dates from the static export, which served each page's RSC payload as `.txt`. Those files are gone; what it
 * still covers is the IndexNow key file, which is not a page. `/llms.txt` is allowed back: it is meant to be read.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/llms.txt", "/_next/static/*.css", "/_next/static/*.woff2"],
      disallow: ["/_next/", "/*.txt$", "/settings"],
    },
    sitemap: siteHref("/sitemap.xml"),
  };
}
