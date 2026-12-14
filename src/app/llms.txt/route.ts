import { SITE_REPO, siteHref } from "@shared/site";
import { SITE_PAGES, type SitePage } from "../site-pages";

/** Prerendered at build time, like the sitemap: nothing here depends on the request. */
export const dynamic = "force-static";

const line = (p: SitePage): string => `- [${p.title}](${siteHref(p.path)}): ${p.blurb}`;

/**
 * /llms.txt (llmstxt.org): what higgsfree is, in plain words, and links to the pages worth reading. Built from
 * `SITE_PAGES`, the sitemap's list, so the two can't drift. It names no prices and no per-provider model lists:
 * those change, and the pages carry them.
 */
export function GET(): Response {
  const body = [
    "# higgsfree",
    "",
    "> higgsfree is a free, open-source AI image and video studio at higgsfree.com. It runs image and video models such as Veo 3.1, Kling 3.0, Seedance 2.5 and Nano Banana Pro on your own OpenRouter, fal or other provider key, in your browser. You pay the provider per clip at its own price, with no account and no subscription. It is an open-source Higgsfield alternative, not affiliated with Higgsfield.",
    "",
    "It's not the talking-avatar pipeline also called higgsfree on GitHub (kunal12203/higgsfree), an unrelated project.",
    "",
    "Keys and generated files stay in the browser: requests go from the browser to each provider, except ByteDance's, Replicate's and Wivy's, which pass through the site's server without being stored. The same app can be self-hosted from the GitHub repository.",
    "",
    "## The app",
    "",
    ...SITE_PAGES.filter((p) => !p.guide).map(line),
    "",
    "## Guides",
    "",
    ...SITE_PAGES.filter((p) => p.guide).map(line),
    "",
    "## Source",
    "",
    `- [GitHub repository](${SITE_REPO}): the source, how to run it yourself, and the license (Beerware)`,
    `- [Models](${SITE_REPO}/blob/main/docs/MODELS.md): every model in the app, its options, and the providers that run it`,
    `- [Security](${SITE_REPO}/blob/main/SECURITY.md): where keys and files go, and what a hosted copy can see`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
