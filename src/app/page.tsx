import type { Metadata } from "next";
import { HomeAbout } from "@/components/content/HomeAbout";
import VideoView from "@/features/video/VideoView";
import { SITE_DESCRIPTION, SITE_REPO, siteHref } from "@shared/site";
import { loadClipPrices } from "./clip-prices";
import { card } from "./meta";

/**
 * The front door is the Video view, rendered here rather than redirected to `/video`: a client-side
 * redirect left the most-linked url on the site a blank stub, and `/` and `/video` competing as
 * duplicates. `/video` still serves the same view for old links, and canonicals back to this page.
 */
export const metadata: Metadata = {
  alternates: { canonical: "/" },
  ...card({ url: "/" }),
};

/** Tells Google what the page is, since the app itself renders in the browser and has little text to read. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "higgsfree",
  url: siteHref("/"),
  description: SITE_DESCRIPTION,
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Web browser",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  license: "https://spdx.org/licenses/Beerware.html",
  sameAs: SITE_REPO,
  image: siteHref("/og-image.png"),
};

/** Prerendered once per build: the About section quotes the build's prices. */
export const dynamic = "force-static";

export default async function Home() {
  const prices = await loadClipPrices();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <VideoView />
      {/* Plain text under the feed, in the prerendered HTML: the feed itself renders in the browser. */}
      <HomeAbout prices={prices} />
    </>
  );
}
