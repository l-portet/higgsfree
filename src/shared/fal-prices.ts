/**
 * fal's list prices for every endpoint the catalog routes to, as each endpoint's page
 * (`fal.ai/models/<endpoint>/llms.txt`) gave them on 15 Oct 2026. They are the app's estimates for runs on
 * fal, as `estCostUsd` / `estCostPerSecUsd` are for OpenRouter. fal has no public catalog to refresh them
 * from: its pricing API needs a key and gives one unit price per endpoint, without the resolution, audio
 * and quality tiers below. `src/client/lib/fal-pricing.ts` prices a request with them.
 */
import type { ImageAspectRatio, ImageSize, VideoResolution } from "./types.ts";

/** USD, the same at every resolution or by the app's resolution (fal's value when it differs is noted). */
export type ByResolution = number | Partial<Record<VideoResolution, number>>;

export type FalPrice =
  | {
      /** Per second of output video. */
      unit: "second";
      usd: ByResolution;
      /** With the audio track on, when it costs more. */
      audioUsd?: ByResolution;
      /** A limited-time rate, used up to and including `until` (YYYY-MM-DD, UTC). */
      promo?: { until: string; usd: ByResolution };
      /**
       * With reference videos attached: the run is billed on the clip plus the reference videos' length, at this rate
       * (Seedance 2.6, like `ListPrice.videoInputAmount`). Absent = the reference videos are not billed.
       */
      videoInputUsd?: ByResolution;
    }
  | {
      unit: "image";
      usd: number | Partial<Record<ImageSize, number>>;
      /** When the price depends on the output size: by the aspect ratio the app asks for (`auto`: fal's default size). */
      byAspect?: Partial<Record<ImageAspectRatio, number>>;
      /** Each reference image sent is billed on top, for every image made (Seedream 5.5's edits). */
      inputImageUsd?: number;
    }
  | {
      /** Per megapixel of output (1024 x 1024 pixels), rounded up, at least one. */
      unit: "megapixel";
      usd: number;
    };

const NANO_BANANA_PRO: FalPrice = { unit: "image", usd: { "1K": 0.15, "2K": 0.15, "4K": 0.3 } };
const NANO_BANANA_2: FalPrice = { unit: "image", usd: { "1K": 0.08, "2K": 0.12, "4K": 0.16 } };
// Billed in tokens at high quality (fal's default); these are fal's per-size figures for high.
const GPT_IMAGE_2: FalPrice = {
  unit: "image",
  usd: 0.211,
  byAspect: { auto: 0.145, "1:1": 0.211, "4:3": 0.145, "3:4": 0.145, "3:2": 0.165, "2:3": 0.165, "16:9": 0.158, "9:16": 0.158 },
};
// Read 13 Nov 2026: up to 2.61 MP (1K, and fal's 1.5K) or above it (2K). Edits add $0.012 for each reference image.
const SEEDREAM_5_5: FalPrice = { unit: "image", usd: { "1K": 0.03, "2K": 0.0405 } };
// Read 18 Nov 2026: $0.063 per "unit" on both endpoints, which is Kling's own price for one image at 2K (fal's default).
// Kling's own list also charges $0.094 at 4K, $0.157 at 8K and $0.003 for each reference image; fal says neither how many
// units a 4K image takes nor whether it bills references, so 4K has no estimate and references add nothing.
const KLING_IMAGE_V4: FalPrice = { unit: "image", usd: { "2K": 0.063 } };
// Read 4 Dec 2026: by `resolution` only, on both endpoints; the ratio and the number of references (up to 10) do not change it.
const FLUX_3_1_IMAGE: FalPrice = { unit: "image", usd: { "1K": 0.03, "2K": 0.06, "4K": 0.28 } };
// Read 17 Dec 2026: $0.01 a generated image on both endpoints, whatever the ratio or the number of references (up to 10).
const MUSE_IMAGE_2: FalPrice = { unit: "image", usd: 0.01 };
// Read 31 Dec 2026: $0.012 a generated image up to 2,250,000 pixels (1K) and $0.024 above (2K), on both endpoints. Edits
// add $0.008 for each input image.
const QWEN_IMAGE_3_5: FalPrice = { unit: "image", usd: { "1K": 0.012, "2K": 0.024 } };
const KLING_V3_PRO: FalPrice = { unit: "second", usd: 0.112, audioUsd: 0.168 };
const KLING_V3_STANDARD: FalPrice = { unit: "second", usd: 0.084, audioUsd: 0.126 };
// The US-hosted endpoints, read 14 Dec 2026 from both endpoints' pages (the same on each, with or without sound). 4K is
// priced here only: neither the catalog nor OpenRouter's live list (480p to 1080p) offers it for Seedance 2.5.
const SEEDANCE_2_5: FalPrice = { unit: "second", usd: { "480p": 0.2205, "720p": 0.473, "1080p": 1.164, "4K": 1.84 } };
// Seedance 2.6 (read 22 Dec 2026, the same on all three endpoints, with or without sound): $0.0234 per 1,000 video tokens
// at 720p, $0.0256 at 1080p, $0.0104 at 4K, with width × height × 24 / 1024 tokens a second, so $0.50544, $1.24416 and
// $2.02176 a second for a 16:9 frame. With reference videos: $0.0140, $0.0154 and $0.0064 per 1,000 tokens on the clip
// plus the reference videos.
const SEEDANCE_2_6: FalPrice = {
  unit: "second",
  usd: { "720p": 0.50544, "1080p": 1.24416, "4K": 2.02176 },
  videoInputUsd: { "720p": 0.3024, "1080p": 0.74844, "4K": 1.24416 },
};
const MINIMAX_H3: FalPrice = { unit: "second", usd: { "480p": 0.05, "768p": 0.06, "2K": 0.13, "4K": 0.16 } };
const MINIMAX_H3_MAX: FalPrice = {
  unit: "second",
  usd: { "480p": 0.05, "768p": 0.08, "1080p": 0.16 },
  promo: { until: "2026-10-15", usd: { "480p": 0.03, "768p": 0.048, "1080p": 0.096 } },
};
const GEMINI_OMNI_FLASH: FalPrice = { unit: "second", usd: { "720p": 0.1, "1080p": 0.15, "4K": 0.3 } };
// Read 6 Nov 2026. Sound included; fal's 360p ($0.0273) is not listed, the app has no 360p.
const GEMINI_OMNI_FLASH_1_2: FalPrice = { unit: "second", usd: { "720p": 0.0819, "1080p": 0.1229, "4K": 0.2457 } };
const FLUX_3_DRAFT: FalPrice = { unit: "second", usd: 0.06 };
// Launch offer (read 19 Oct 2026): 75% off from 15 Oct through 7 Nov.
const FLUX_3_MAX: FalPrice = {
  unit: "second",
  usd: { "720p": 0.17, "1080p": 0.29 },
  promo: { until: "2026-11-07", usd: { "720p": 0.0425, "1080p": 0.0725 } },
};
const KLING_O3_PRO: FalPrice = { unit: "second", usd: 0.112, audioUsd: 0.14 };
// Read 22 Oct 2026, while fal still says API access is "coming soon".
const KLING_V4: FalPrice = { unit: "second", usd: { "720p": 0.157, "1080p": 0.235 } };
// Kling 4.5 Preview (read 2 Jan 2027; $0.197 on 15 Dec 2026): $0.246 per second of output at 1080p, the same on
// text-to-video and image-to-video. fal's 480p ($0.066 a second) is Draft Mode, which the app does not send to fal (its 480p runs on kie.ai and APIMart).
const KLING_V4_5: FalPrice = { unit: "second", usd: { "1080p": 0.246 } };
const PIXVERSE_6: FalPrice = { unit: "second", usd: { "720p": 0.045, "1080p": 0.09 }, audioUsd: { "720p": 0.06, "1080p": 0.115 } };
// Read 12 Nov 2026. fal's 360p and 540p are not listed, the app has neither.
const PIXVERSE_6_MAX: FalPrice = { unit: "second", usd: { "720p": 0.099, "1080p": 0.198 }, audioUsd: { "720p": 0.135, "1080p": 0.252 } };
// PixVerse V7 (read 15 Dec 2026): per second by `resolution`, sound included, the same on text-to-video and
// image-to-video. Its reference-to-video endpoint (same rates, plus the reference videos' seconds) is not routed.
const PIXVERSE_7: FalPrice = { unit: "second", usd: { "480p": 0.03552, "720p": 0.07104, "1080p": 0.14208, "2K": 0.2664 } };
// HappyWan (read 8 Dec 2026): per second of output, sound and frames included, the same on text-to-video and
// image-to-video. Launch offer: 50% off on both until 14 Dec 2026, 00:00 UTC.
const HAPPYWAN: FalPrice = {
  unit: "second",
  usd: { "480p": 0.05, "720p": 0.1, "1080p": 0.2 },
  promo: { until: "2026-12-13", usd: { "480p": 0.025, "720p": 0.05, "1080p": 0.1 } },
};
// HappyWan Prime (read 9 Dec 2026): as HappyWan, at $0.068 / $0.14 / $0.28 a second, the same launch offer (50% off
// until 14 Dec 2026, 00:00 UTC).
const HAPPYWAN_PRIME: FalPrice = {
  unit: "second",
  usd: { "480p": 0.068, "720p": 0.14, "1080p": 0.28 },
  promo: { until: "2026-12-13", usd: { "480p": 0.034, "720p": 0.07, "1080p": 0.14 } },
};
// FLUX 3.1 Video (read 10 Dec 2026): per second by `resolution` (2K and 4K are fal's 1440p and 2160p), sound included, the
// ratio does not change it; the same on text-to-video and image-to-video. Reference-to-video costs a little more, and its
// references are not billed.
const FLUX_3_1_VIDEO: FalPrice = { unit: "second", usd: { "720p": 0.12, "1080p": 0.22, "2K": 0.28, "4K": 0.41 } };
const FLUX_3_1_VIDEO_REFERENCE: FalPrice = { unit: "second", usd: { "720p": 0.13, "1080p": 0.23, "2K": 0.3, "4K": 0.44 } };
// MAGI-2 (read 10 Dec 2026): $0.10 per second of output at 1080p (its only resolution), the same on all three endpoints;
// fal names no other charge (sound, references).
const MAGI_2: FalPrice = { unit: "second", usd: 0.1 };
// Muse Video 2 (read 17 Dec 2026): $0.08 per second of output at 720p (its only resolution), sound included, the same on
// text-to-video, image-to-video and reference-to-video; fal names no charge for the frame or the references.
const MUSE_VIDEO_2: FalPrice = { unit: "second", usd: 0.08 };
// 2K and 4K are fal's 1440p and 2160p.
const LTX_2_3: FalPrice = { unit: "second", usd: { "1080p": 0.08, "2K": 0.16, "4K": 0.32 } };

export const FAL_PRICES: Record<string, FalPrice> = {
  // ---------- image ----------
  "fal-ai/nano-banana-pro": NANO_BANANA_PRO,
  "fal-ai/nano-banana-pro/edit": NANO_BANANA_PRO,
  "fal-ai/nano-banana-2": NANO_BANANA_2,
  "fal-ai/nano-banana-2/edit": NANO_BANANA_2,
  "openai/gpt-image-2": GPT_IMAGE_2,
  "openai/gpt-image-2/edit": GPT_IMAGE_2,
  "fal-ai/flux-pro/kontext/text-to-image": { unit: "image", usd: 0.04 },
  "fal-ai/flux-pro/kontext": { unit: "image", usd: 0.04 },
  "fal-ai/flux-pro/v1.1-ultra": { unit: "image", usd: 0.06 },
  // Read 20 Nov 2026, at medium quality (fal's default): $0.06 an image up to 2K (4,194,304 px), which every size the app
  // sends stays under (fal's own `auto`, "about 2K", is taken to as well). Above it, $0.12 (text-to-image) and $0.20 (edit).
  // An edit with `auto` keeps its source's size, so a source larger than 2048 × 2048 in area is billed at the higher rate,
  // which the estimate does not see.
  "ideogram/v4.6": { unit: "image", usd: 0.06 },
  "ideogram/v4.6/edit": { unit: "image", usd: 0.06 },
  // Medium quality (fal's default); the size does not change the price.
  "ideogram/v4.5": { unit: "image", usd: 0.06 },
  "ideogram/v4.5/edit": { unit: "image", usd: 0.06 },
  "bytedance/seedream/v5.5/text-to-image": SEEDREAM_5_5,
  "bytedance/seedream/v5.5/edit": { ...SEEDREAM_5_5, inputImageUsd: 0.012 },
  "kling/v4/text-to-image": KLING_IMAGE_V4,
  "kling/v4/image-to-image": KLING_IMAGE_V4,
  "blackforestlabs/flux-3.1/text-to-image": FLUX_3_1_IMAGE,
  "blackforestlabs/flux-3.1/edit-image": FLUX_3_1_IMAGE,
  "meta/muse-image-2": MUSE_IMAGE_2,
  "meta/muse-image-2/edit": MUSE_IMAGE_2,
  "alibaba/qwen-image-3.5/text-to-image": QWEN_IMAGE_3_5,
  "alibaba/qwen-image-3.5/edit": { ...QWEN_IMAGE_3_5, inputImageUsd: 0.008 },
  "fal-ai/qwen-image-edit-2511": { unit: "megapixel", usd: 0.03 },
  "fal-ai/z-image/turbo": { unit: "megapixel", usd: 0.005 },
  "fal-ai/flux/dev": { unit: "megapixel", usd: 0.025 },
  "fal-ai/flux/schnell": { unit: "megapixel", usd: 0.003 },

  // ---------- video ----------
  "bytedance/seedance-2.6/text-to-video": SEEDANCE_2_6,
  "bytedance/seedance-2.6/image-to-video": SEEDANCE_2_6,
  "bytedance/seedance-2.6/reference-to-video": SEEDANCE_2_6,
  "bytedance/seedance-2.5/us/text-to-video": SEEDANCE_2_5,
  "bytedance/seedance-2.5/us/image-to-video": SEEDANCE_2_5,
  "minimax/h3/text-to-video": MINIMAX_H3,
  "minimax/h3/image-to-video": MINIMAX_H3,
  "minimax/h3-max/text-to-video": MINIMAX_H3_MAX,
  "minimax/h3-max/image-to-video": MINIMAX_H3_MAX,
  "fal-ai/kling-video/v3/pro/text-to-video": KLING_V3_PRO,
  "fal-ai/kling-video/v3/pro/image-to-video": KLING_V3_PRO,
  "fal-ai/kling-video/v3/standard/text-to-video": KLING_V3_STANDARD,
  "fal-ai/kling-video/v3/standard/image-to-video": KLING_V3_STANDARD,
  // Per second of the result, which is as long as the reference video.
  "fal-ai/kling-video/v3/pro/motion-control": { unit: "second", usd: 0.168 },
  "fal-ai/kling-video/v3/standard/motion-control": { unit: "second", usd: 0.126 },
  "google/gemini-omni-flash/v1.1/text-to-video": GEMINI_OMNI_FLASH,
  "google/gemini-omni-flash/v1.1/image-to-video": GEMINI_OMNI_FLASH,
  "google/gemini-omni-flash/v1.2/text-to-video": GEMINI_OMNI_FLASH_1_2,
  "google/gemini-omni-flash/v1.2/image-to-video": GEMINI_OMNI_FLASH_1_2,
  "blackforestlabs/flux-3-max/text-to-video": FLUX_3_MAX,
  "blackforestlabs/flux-3-max/image-to-video": FLUX_3_MAX,
  "blackforestlabs/flux-3/text-to-video/draft": FLUX_3_DRAFT,
  "blackforestlabs/flux-3/image-to-video/draft": FLUX_3_DRAFT,
  "blackforestlabs/flux-3/first-last-frame-to-video/draft": FLUX_3_DRAFT,
  "blackforestlabs/flux-3.1/text-to-video": FLUX_3_1_VIDEO,
  "blackforestlabs/flux-3.1/image-to-video": FLUX_3_1_VIDEO,
  "blackforestlabs/flux-3.1/reference-to-video": FLUX_3_1_VIDEO_REFERENCE,
  "sand-ai/magi-2/text-to-video": MAGI_2,
  "sand-ai/magi-2/image-to-video": MAGI_2,
  "sand-ai/magi-2/reference-to-video": MAGI_2,
  "meta/muse-video-2/text-to-video": MUSE_VIDEO_2,
  "meta/muse-video-2/image-to-video": MUSE_VIDEO_2,
  "meta/muse-video-2/reference-to-video": MUSE_VIDEO_2,
  "alibaba/happy-wan/text-to-video": HAPPYWAN,
  "alibaba/happy-wan/image-to-video": HAPPYWAN,
  "alibaba/happy-wan/prime/text-to-video": HAPPYWAN_PRIME,
  "alibaba/happy-wan/prime/image-to-video": HAPPYWAN_PRIME,
  "kling/v4/text-to-video": KLING_V4,
  "kling/v4/image-to-video": KLING_V4,
  "kling/v4.5-preview/text-to-video": KLING_V4_5,
  "kling/v4.5-preview/image-to-video": KLING_V4_5,
  "fal-ai/kling-video/o3/pro/text-to-video": KLING_O3_PRO,
  "fal-ai/kling-video/o3/pro/image-to-video": KLING_O3_PRO,
  "fal-ai/kling-video/v3/turbo/pro/text-to-video": { unit: "second", usd: 0.14 },
  "fal-ai/kling-video/v3/turbo/pro/image-to-video": { unit: "second", usd: 0.14 },
  "fal-ai/pixverse/v6/text-to-video": PIXVERSE_6,
  "fal-ai/pixverse/v6/image-to-video": PIXVERSE_6,
  "pixverse/v6/max/text-to-video": PIXVERSE_6_MAX,
  "pixverse/v6/max/image-to-video": PIXVERSE_6_MAX,
  "pixverse/v7/text-to-video": PIXVERSE_7,
  "pixverse/v7/image-to-video": PIXVERSE_7,
  "fal-ai/vidu/q4/image-to-video": {
    unit: "second",
    usd: { "720p": 0.095, "1080p": 0.12, "2K": 0.19, "4K": 0.39 },
    promo: { until: "2026-11-30", usd: { "720p": 0.0665, "1080p": 0.084, "2K": 0.133, "4K": 0.273 } },
  },
  "fal-ai/ltx-2.3/text-to-video": LTX_2_3,
  "fal-ai/ltx-2.3/image-to-video": LTX_2_3,
  // Video editing (read 19 Oct 2026): per second of the edited clip, which is as long as the source.
  "blackforestlabs/flux-3/edit-video": { unit: "second", usd: 0.03 },
  "fal-ai/kling-video/o3/pro/video-to-video/edit": { unit: "second", usd: 0.168 },
  "fal-ai/kling-video/o3/standard/video-to-video/edit": { unit: "second", usd: 0.126 },
  "google/gemini-omni-flash/v1.1/edit": GEMINI_OMNI_FLASH,
  "google/gemini-omni-flash/v1.2/edit": GEMINI_OMNI_FLASH_1_2,
  // $0.05 (480p) or $0.07 (720p) per second of output plus $0.01 per second of input.
  "xai/grok-imagine-video/edit-video": { unit: "second", usd: { "480p": 0.06, "720p": 0.08 } },
  "fal-ai/wan/v2.7/edit-video": { unit: "second", usd: { "720p": 0.1, "1080p": 0.15 } },
};
