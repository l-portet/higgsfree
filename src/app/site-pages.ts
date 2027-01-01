import type { MetadataRoute } from "next";

/**
 * The pages worth indexing, for the sitemap and llms.txt. Left out on purpose: `/video`, which is the same view as `/`
 * and canonicals to it, and `/favorites` and `/settings`: views onto a library that lives in the visitor's own
 * browser, so to a crawler they are empty and interchangeable. Those carry `noindex`.
 *
 * `updated` is the day the page's own text last changed: change it with the page. The price tables some pages carry
 * follow each build and don't count, so the sitemap's dates stay meaningful instead of all being the build's.
 */
export interface SitePage {
  path: string;
  /** The page's heading, or what the page is. */
  title: string;
  /** One line on what it says, for llms.txt: no prices and no per-provider model lists, which change. */
  blurb: string;
  /** `YYYY-MM-DD`. */
  updated: string;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
  priority: number;
  /** Listed under "Guides" in llms.txt rather than with the app itself. */
  guide?: boolean;
}

export const SITE_PAGES: SitePage[] = [
  {
    path: "/",
    title: "Video studio",
    blurb: "Make AI videos from a prompt or from images on your own key, and see what each clip costs before you generate.",
    updated: "2026-12-31",
    changeFrequency: "weekly",
    priority: 1,
  },
  {
    path: "/image",
    title: "Image studio",
    blurb: "Make and edit AI images from a prompt and reference images on your own key, up to 4K.",
    updated: "2026-12-11",
    changeFrequency: "weekly",
    priority: 0.8,
  },
  {
    path: "/pay-per-clip",
    title: "What one AI video clip costs, with no subscription",
    blurb: "What one clip of the main video models costs when you pay the provider per clip, compared across providers.",
    updated: "2026-12-27",
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    path: "/higgsfield-alternative",
    title: "A free, open-source Higgsfield alternative that runs on your own API keys",
    blurb: "How higgsfree compares with Higgsfield: the same kind of models, paid per clip on your own key instead of a plan with credits. Also compares the open-source Higgsfield alternatives, and answers whether the Higgsfield API is free.",
    updated: "2027-01-01",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/krea-alternative",
    title: "A Krea alternative with no monthly plan: pay only for what you generate",
    blurb: "How higgsfree compares with Krea: the same kind of models, paid per generation on your own key instead of a plan with monthly compute units.",
    updated: "2026-12-04",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/openart-alternative",
    title: "An OpenArt alternative without a subscription: pay per image or clip",
    blurb: "How higgsfree compares with OpenArt: many of the same models, paid per generation on your own key instead of a plan whose monthly credits don't roll over.",
    updated: "2026-12-05",
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/openrouter",
    title: "Use your OpenRouter credits to make AI images and videos, without code",
    blurb: "Paste an OpenRouter key and run image and video models from a normal interface, billed to your OpenRouter balance. Also answers whether an OpenRouter key works with Higgsfield.",
    updated: "2026-12-26",
    changeFrequency: "weekly",
    priority: 0.6,
    guide: true,
  },
  {
    path: "/fal",
    title: "FAL_KEY: use your fal API key without writing code",
    blurb: "Paste a fal key (the key fal's code libraries read as FAL_KEY) and run fal's image and video models, motion control and video editors from a normal interface.",
    updated: "2026-12-19",
    changeFrequency: "weekly",
    priority: 0.6,
    guide: true,
  },
  {
    path: "/video-editing",
    title: "Edit a video with a prompt: change what's in a clip and keep its motion",
    blurb: "Change something in a clip by describing it, like \"make it snow\", and keep the clip's motion and framing.",
    updated: "2026-12-03",
    changeFrequency: "weekly",
    priority: 0.6,
    guide: true,
  },
  {
    path: "/motion-control",
    title: "Make a photo move like a reference video, with Kling 3.0 Motion Control",
    blurb: "Give a character image and a reference video, and the character moves the way the person in the video does.",
    updated: "2026-12-03",
    changeFrequency: "weekly",
    priority: 0.6,
    guide: true,
  },
];
