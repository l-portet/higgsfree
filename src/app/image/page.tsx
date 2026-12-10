import type { Metadata } from "next";
import { findImageModel } from "@shared/models";
import { IMAGE_ABOUT_MODELS, ImageAbout } from "@/components/content/ImageAbout";
import ImageView from "@/features/image/ImageView";
import { card } from "../meta";

const TITLE = "AI image generation";
/** Names from the catalog, so a rename flows through; a test checks every id exists. */
const NAMED = [IMAGE_ABOUT_MODELS.nanoBanana3, IMAGE_ABOUT_MODELS.nanoBananaPro, IMAGE_ABOUT_MODELS.gpt54, IMAGE_ABOUT_MODELS.seedream]
  .map((id) => findImageModel(id)?.name ?? id)
  .join(", ");
const DESCRIPTION = `Make and edit images with ${NAMED} and more on your own API key, at the provider's price per image. Open source, no account, no subscription.`;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/image" },
  ...card({ url: "/image", title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

export default function Page() {
  return (
    <>
      <ImageView />
      {/* Plain text under the feed, in the prerendered HTML: the feed itself renders in the browser. */}
      <ImageAbout />
    </>
  );
}
