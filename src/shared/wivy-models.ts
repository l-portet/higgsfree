/**
 * What each Wivy model the catalog routes to takes and costs, keyed by Wivy's model id.
 *
 * Fields. Wivy publishes each model's input schema at `GET /api/v1/models/<id>/runtime`, which needs a key; none was
 * at hand, so what is here is only what its public docs show (https://wivy.ai/docs, /docs/generations and
 * /docs/file-uploads, read 14 Dec 2026): Seedance 2.5's `text-to-video` mode with `prompt`, `resolution` (`"480p"`),
 * `duration_seconds` (4, 5) and, in the docs' reference-to-video example, `aspect_ratio` (`"9:16"`). The other values
 * sent (720p, the other ratios, 4 to 30 s) are assumed from Seedance 2.5 itself, not read from Wivy. Its other modes
 * (`image-to-video` with `first_image_id`, `reference-to-video` with `reference_image_ids`) are documented but not
 * wired: they take Wivy asset ids or public https urls, and the app's images are data URLs (docs/WIVY.md).
 *
 * Prices. Only rates Wivy publishes for its API, and only for exactly what each covers: the "From $… / s" captions of
 * https://wivy.ai/pricing, whose hover titles name the resolution and mode (read 14 Dec 2026; "API rates shown
 * above · Creative plan rates are based on credits below" on the same page). Credit-based Creative plan rates are
 * not API prices and are not used. Anything else is unpriced (`undefined`), which never wins a run over a priced
 * provider (`routeQuotes` in `video-cost.ts`).
 */
import type { VideoAspectRatio, VideoResolution } from "./types";

export interface WivyVideoInfo {
  kind: "video";
  /** The `mode` a prompt-only run is sent as. */
  textToVideo: string;
  /** `duration_seconds`, in whole seconds. */
  duration: { min: number; max: number };
  /** `resolution`, by the app's resolution. */
  resolutions: Partial<Record<VideoResolution, string>>;
  /** `aspect_ratio` values; none is sent when the composer gives none. */
  aspectRatios: readonly VideoAspectRatio[];
  /** Published USD per second, by mode and resolution. A combination not listed is unpriced. */
  usdPerSecond: Record<string, Partial<Record<VideoResolution, number>>>;
}

export type WivyModelInfo = WivyVideoInfo;

export const WIVY_MODELS: Record<string, WivyModelInfo> = {
  "seedance-2.5": {
    kind: "video",
    textToVideo: "text-to-video",
    duration: { min: 4, max: 30 },
    resolutions: { "480p": "480p", "720p": "720p" },
    aspectRatios: ["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"],
    // wivy.ai/pricing, 14 Dec 2026: "Seedance 2.5 · From $0.04 / s", titled "480p · Text to video". 720p: no API rate.
    usdPerSecond: { "text-to-video": { "480p": 0.04 } },
  },
};
