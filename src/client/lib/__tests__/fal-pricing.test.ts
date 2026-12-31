/** Cost estimates for runs on fal: every routed endpoint has a price, and requests are priced as they would be sent. */
import { describe, expect, it } from "vitest";
import { FAL_PRICES } from "@shared/fal-prices";
import { findImageModel, findVideoModel, IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import type { ImageModel, ImageSize, VideoModel } from "@shared/types";
import { estimateFalImageCost, estimateFalVideoCost } from "../fal-pricing";

const image = (id: string): ImageModel => {
  const m = findImageModel(id);
  if (!m) throw new Error(`catalog has no ${id}`);
  return m;
};
const video = (id: string): VideoModel => {
  const m = findVideoModel(id);
  if (!m) throw new Error(`catalog has no ${id}`);
  return m;
};
const PROMO = new Date("2026-10-15T12:00:00Z");
const LATER = new Date("2026-12-01T12:00:00Z");

describe("fal prices", () => {
  it("cover every endpoint the catalog routes to, at every size and resolution it offers, and nothing else", () => {
    const routed = new Set<string>();
    // fal bills these in tokens and gives no per-size figure for them (read 5 Nov 2026): no estimate rather than a guessed one.
    // MiniMax H3 Image likewise (read 11 Nov 2026), and MAI-Image-2.7 (read 18 Nov 2026: $5 / $8 / $34 per 1M input text /
    // input image / output image tokens; fal's only figure is $0.034816 for a 1024×1024 output, before input tokens), and
    // Nano Banana 3 (read 9 Dec 2026: $1.764 / $8.823 / $35.294 per 1M input / output text and thinking / output image tokens).
    const unpriced = new Set([
      "openai/gpt-image-2.6/flare/text-to-image", "openai/gpt-image-2.6/flare/edit", "openai/gpt-image-2.6/sunburst/text-to-image", "openai/gpt-image-2.6/sunburst/edit",
      "minimax/h3-image/text-to-image", "minimax/h3-image/edit",
      "microsoft/mai-image-2.7/text-to-image", "microsoft/mai-image-2.7/edit",
      "google/nano-banana-3", "google/nano-banana-3/edit",
    ]);
    // fal gives Kling Image 4.0's price at 2K only (read 18 Nov 2026): 4K has no estimate rather than a guessed one.
    const unpricedSizes: Record<string, ImageSize[]> = { "kling/v4/text-to-image": ["4K"], "kling/v4/image-to-image": ["4K"] };
    // Upscalers are priced in `upscale.ts` (by the output's size, or a flat rate), not from `FAL_PRICES`.
    for (const m of IMAGE_MODELS.filter((i) => !i.caps.upscale)) {
      for (const e of [m.fal?.textToImage, m.fal?.edit]) {
        if (!e) continue;
        routed.add(e);
        if (unpriced.has(e)) {
          expect(FAL_PRICES[e], `${e} is listed as unpriced`).toBeUndefined();
          continue;
        }
        const p = FAL_PRICES[e];
        expect(p, `${e} has no price`).toBeDefined();
        if (p?.unit !== "image" || typeof p.usd === "number") continue;
        for (const s of m.sizes) {
          if (unpricedSizes[e]?.includes(s)) expect(p.usd[s], `${e} at ${s} is listed as unpriced`).toBeUndefined();
          else expect(p.usd[s], `${e} at ${s}`).toBeDefined();
        }
      }
    }
    for (const m of VIDEO_MODELS.filter((v) => !v.hidden && !v.caps.upscale)) {
      for (const e of [m.fal?.textToVideo, m.fal?.imageToVideo, m.fal?.firstLastFrameToVideo, m.fal?.referenceToVideo, m.fal?.motionControl, m.fal?.edit]) {
        if (!e) continue;
        routed.add(e);
        const p = FAL_PRICES[e];
        expect(p?.unit, `${e} has no per-second price`).toBe("second");
        if (p?.unit !== "second") continue;
        // Every resolution fal takes: a `refuseUnmapped` route leaves the ones it does not map to another provider (Kling 4.5's 480p, on kie.ai and APIMart).
        const sent = m.resolutions.filter((r) => !m.fal?.refuseUnmapped || m.fal.resolutions?.[r]);
        for (const usd of [p.usd, p.audioUsd, p.promo?.usd, p.videoInputUsd]) {
          if (usd === undefined || typeof usd === "number") continue;
          for (const r of sent) expect(usd[r], `${e} at ${r}`).toBeDefined();
        }
      }
    }
    expect(Object.keys(FAL_PRICES).filter((e) => !routed.has(e))).toEqual([]);
  });
});

describe("estimateFalVideoCost", () => {
  it("prices by the second at the resolution sent, with fal's own rate for shared models", () => {
    const seedance = video("bytedance/seedance-2.5");
    expect(estimateFalVideoCost(seedance, { duration: 5, resolution: "720p", audio: true })).toBeCloseTo(2.365);
    expect(estimateFalVideoCost(seedance, { duration: 5, resolution: "480p", audio: false, firstFrame: true })).toBeCloseTo(1.1025);
    expect(estimateFalVideoCost(video("fal/gemini-omni-flash-1.1"), { duration: 8, resolution: "4K" })).toBeCloseTo(2.4);
    expect(estimateFalVideoCost(video("google/gemini-omni-flash-1.2"), { duration: 10, resolution: "1080p" })).toBeCloseTo(1.229);
    expect(estimateFalVideoCost(video("google/gemini-omni-flash-1.2"), { duration: 15, resolution: "4K", firstFrame: true })).toBeCloseTo(3.6855);
    expect(estimateFalVideoCost(video("fal/kling-v4"), { duration: 10, resolution: "1080p", firstFrame: true })).toBeCloseTo(2.35);
    expect(estimateFalVideoCost(video("fal/kling-v4.5"), { duration: 10, resolution: "1080p" })).toBeCloseTo(1.97);
    expect(estimateFalVideoCost(video("fal/kling-v4.5"), { duration: 45, lastFrame: true })).toBeCloseTo(8.865);
    // 480p runs on kie.ai and APIMart only: fal refuses it, so it has no fal price.
    expect(estimateFalVideoCost(video("fal/kling-v4.5"), { duration: 5, resolution: "480p" })).toBeUndefined();
  });

  it("charges the audio rate unless audio is off, and a flat rate when the model has no resolution", () => {
    const kling = video("kwaivgi/kling-v3.0-pro");
    expect(estimateFalVideoCost(kling, { duration: 5, audio: false })).toBeCloseTo(0.56);
    expect(estimateFalVideoCost(kling, { duration: 5, audio: true })).toBeCloseTo(0.84);
    expect(estimateFalVideoCost(video("fal/kling-o3-pro"), { duration: 5, audio: true })).toBeCloseTo(0.7);
    expect(estimateFalVideoCost(video("fal/pixverse-v6"), { duration: 10, resolution: "1080p", audio: true })).toBeCloseTo(1.15);
    expect(estimateFalVideoCost(video("pixverse/pixverse-v6-max"), { duration: 10, resolution: "1080p", audio: true })).toBeCloseTo(2.52);
    expect(estimateFalVideoCost(video("pixverse/pixverse-v6-max"), { duration: 5, resolution: "720p", audio: false, firstFrame: true })).toBeCloseTo(0.495);
    // PixVerse V7: sound included, the same rate on both endpoints.
    const v7 = video("pixverse/pixverse-v7");
    expect(estimateFalVideoCost(v7, { duration: 5, resolution: "720p", audio: true })).toBeCloseTo(0.3552);
    expect(estimateFalVideoCost(v7, { duration: 5, resolution: "720p", audio: false, firstFrame: true })).toBeCloseTo(0.3552);
    expect(estimateFalVideoCost(v7, { duration: 60, resolution: "2K", audio: true })).toBeCloseTo(15.984);
    expect(estimateFalVideoCost(v7, { duration: 10, resolution: "480p" })).toBeCloseTo(0.3552);
  });

  it("follows the endpoint the frames pick, and refuses what the run would refuse", () => {
    const draft = video("fal/flux-3-video-draft");
    expect(estimateFalVideoCost(draft, { duration: 10, firstFrame: true, lastFrame: true })).toBeCloseTo(0.6);
    expect(estimateFalVideoCost(draft, { duration: 10, lastFrame: true })).toBeUndefined();
    expect(estimateFalVideoCost(video("fal/vidu-q4"), { duration: 5, resolution: "1080p" })).toBeUndefined();
    const omni = video("google/gemini-omni-flash-1.2");
    expect(estimateFalVideoCost(omni, { duration: 10, firstFrame: true, lastFrame: true })).toBeCloseTo(0.819);
    expect(estimateFalVideoCost(omni, { duration: 12, firstFrame: true, lastFrame: true })).toBeUndefined();
  });

  it("uses a promotional rate up to its last day", () => {
    const vidu = video("fal/vidu-q4");
    expect(estimateFalVideoCost(vidu, { duration: 5, resolution: "1080p", firstFrame: true }, PROMO)).toBeCloseTo(0.42);
    expect(estimateFalVideoCost(vidu, { duration: 5, resolution: "1080p", firstFrame: true }, LATER)).toBeCloseTo(0.6);
    const h3max = video("minimax/hailuo-3-max");
    expect(estimateFalVideoCost(h3max, { duration: 6, resolution: "768p" }, PROMO)).toBeCloseTo(0.288);
    expect(estimateFalVideoCost(h3max, { duration: 6, resolution: "768p" }, new Date("2026-10-16T00:00:00Z"))).toBeCloseTo(0.48);
    const flux = video("fal/flux-3-max");
    expect(estimateFalVideoCost(flux, { duration: 10, resolution: "1080p" }, new Date("2026-11-07T23:00:00Z"))).toBeCloseTo(0.725);
    expect(estimateFalVideoCost(flux, { duration: 10, resolution: "1080p" }, new Date("2026-11-08T00:00:00Z"))).toBeCloseTo(2.9);
  });

  it("HappyWan: $0.05 / $0.10 / $0.20 a second on both endpoints, sound included, half that through 13 Dec 2026", () => {
    const m = video("alibaba/happywan");
    const promo = new Date("2026-12-13T23:59:00Z");
    const after = new Date("2026-12-14T00:00:00Z");
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "1080p" }, promo)).toBeCloseTo(0.5);
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "1080p" }, after)).toBeCloseTo(1);
    expect(estimateFalVideoCost(m, { duration: 45, resolution: "480p", audio: false }, after)).toBeCloseTo(2.25);
    expect(estimateFalVideoCost(m, { duration: 10, resolution: "720p", audio: true, firstFrame: true, lastFrame: true }, after)).toBeCloseTo(1);
    expect(estimateFalVideoCost(m, { duration: 10, resolution: "720p", firstFrame: true }, promo)).toBeCloseTo(0.5);
  });

  it("HappyWan Prime: $0.068 / $0.14 / $0.28 a second on both endpoints, sound included, half that through 13 Dec 2026", () => {
    const m = video("alibaba/happywan-prime");
    const promo = new Date("2026-12-13T23:59:00Z");
    const after = new Date("2026-12-14T00:00:00Z");
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "1080p" }, promo)).toBeCloseTo(0.7);
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "1080p" }, after)).toBeCloseTo(1.4);
    expect(estimateFalVideoCost(m, { duration: 45, resolution: "480p", audio: false }, after)).toBeCloseTo(3.06);
    expect(estimateFalVideoCost(m, { duration: 10, resolution: "720p", audio: true, firstFrame: true, lastFrame: true }, after)).toBeCloseTo(1.4);
    expect(estimateFalVideoCost(m, { duration: 10, resolution: "720p", firstFrame: true }, promo)).toBeCloseTo(0.7);
  });

  it("FLUX 3.1 Video: $0.12 / $0.22 / $0.28 / $0.41 a second, sound included, $0.13 / $0.23 / $0.30 / $0.44 on the reference endpoint", () => {
    const m = video("black-forest-labs/flux-3-1-video");
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "720p" })).toBeCloseTo(0.6);
    expect(estimateFalVideoCost(m, { duration: 10, resolution: "2K", audio: false })).toBeCloseTo(2.8);
    expect(estimateFalVideoCost(m, { duration: 20, resolution: "4K", firstFrame: true })).toBeCloseTo(8.2);
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "1080p", references: true })).toBeCloseTo(1.15);
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "4K", references: true })).toBeCloseTo(2.2);
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "1080p", references: true, firstFrame: true })).toBeUndefined();
  });

  it("MAGI-2: $0.10 a second on all three endpoints, sound on or off, its references not billed", () => {
    const m = video("sand-ai/magi-2");
    expect(estimateFalVideoCost(m, { duration: 10 })).toBeCloseTo(1);
    expect(estimateFalVideoCost(m, { duration: 30, audio: false, firstFrame: true, lastFrame: true })).toBeCloseTo(3);
    expect(estimateFalVideoCost(m, { duration: 5, references: true, referenceVideos: true, referenceAudios: true })).toBeCloseTo(0.5);
    expect(estimateFalVideoCost(m, { duration: 5, firstFrame: true, referenceVideos: true })).toBeUndefined();
  });

  it("Seedance 2.6: fal's token rates at a 16:9 frame, the same on all three endpoints and without sound; reference videos billed with the clip at their own rate", () => {
    const m = video("bytedance/seedance-2.6");
    expect(estimateFalVideoCost(m, { duration: 5, resolution: "720p" })).toBeCloseTo(2.5272); // $0.0234 per 1,000 tokens × 21,600 a second
    expect(estimateFalVideoCost(m, { duration: 10, resolution: "1080p", firstFrame: true, lastFrame: true })).toBeCloseTo(12.4416);
    expect(estimateFalVideoCost(m, { duration: 30, resolution: "4K", audio: false })).toBeCloseTo(60.6528);
    expect(estimateFalVideoCost(m, { duration: 5, references: true, referenceAudios: true })).toBeCloseTo(2.5272); // images and audio are not billed
    // With reference videos: $0.0140 per 1,000 tokens at 720p on the clip plus the videos (5 s + 10 s).
    expect(estimateFalVideoCost(m, { duration: 5, referenceVideos: true, referenceVideoSec: 10 })).toBeCloseTo(4.536);
    expect(estimateFalVideoCost(m, { duration: 4, resolution: "4K", references: true, referenceVideos: true, referenceVideoSec: 6 })).toBeCloseTo(12.4416);
    // Their length unknown: no estimate.
    expect(estimateFalVideoCost(m, { duration: 5, referenceVideos: true })).toBeUndefined();
    expect(estimateFalVideoCost(m, { duration: 5, firstFrame: true, referenceVideos: true, referenceVideoSec: 3 })).toBeUndefined();
  });

  it("Muse Video 2: $0.08 a second at 720p on all three endpoints, sound included, its references not billed", () => {
    const m = video("meta/muse-video-2");
    expect(estimateFalVideoCost(m, { duration: 5 })).toBeCloseTo(0.4);
    expect(estimateFalVideoCost(m, { duration: 30, resolution: "720p", audio: false })).toBeCloseTo(2.4);
    expect(estimateFalVideoCost(m, { duration: 4, firstFrame: true })).toBeCloseTo(0.32);
    expect(estimateFalVideoCost(m, { duration: 10, references: true })).toBeCloseTo(0.8);
    expect(estimateFalVideoCost(m, { duration: 5, firstFrame: true, lastFrame: true })).toBeUndefined();
    expect(estimateFalVideoCost(m, { duration: 5, firstFrame: true, references: true })).toBeUndefined();
  });

  it("motion control: by the reference video's length, none while it is unknown", () => {
    const motion = video("fal/kling-v3-pro-motion-control");
    expect(estimateFalVideoCost(motion, { duration: 0, videoSec: 7.5 })).toBeCloseTo(1.26);
    expect(estimateFalVideoCost(motion, { duration: 0 })).toBeUndefined();
  });

  it("video editing: by the source's length (what the model keeps of it) at the resolution sent, none while it is unknown", () => {
    expect(estimateFalVideoCost(video("fal/kling-o3-edit"), { duration: 0, videoSec: 10 })).toBeCloseTo(1.68);
    expect(estimateFalVideoCost(video("black-forest-labs/flux-video-edit"), { duration: 0, videoSec: 12 })).toBeCloseTo(0.36);
    expect(estimateFalVideoCost(video("fal/gemini-omni-flash-1.1-edit"), { duration: 0, resolution: "4K", videoSec: 6 })).toBeCloseTo(1.8);
    expect(estimateFalVideoCost(video("fal/gemini-omni-flash-1.2-edit"), { duration: 0, videoSec: 10 })).toBeCloseTo(0.819); // 720p by default
    expect(estimateFalVideoCost(video("fal/wan-2.7-edit"), { duration: 0, videoSec: 4 })).toBeCloseTo(0.6); // 1080p by default
    expect(estimateFalVideoCost(video("fal/grok-imagine-edit"), { duration: 0, resolution: "720p", videoSec: 12 })).toBeCloseTo(0.64); // first 8 s
    expect(estimateFalVideoCost(video("fal/kling-o3-edit"), { duration: 0 })).toBeUndefined();
  });
});

describe("estimateFalImageCost", () => {
  it("per image, by size or by the output size the ratio asks for", () => {
    expect(estimateFalImageCost(image("google/gemini-3-pro-image"), { aspectRatio: "1:1", size: "4K" }, 2, 0)).toBeCloseTo(0.6);
    expect(estimateFalImageCost(image("google/gemini-3.1-flash-image"), { aspectRatio: "16:9", size: "2K" }, 1, 1)).toBeCloseTo(0.12);
    const gpt2 = image("openai/gpt-image-2");
    expect(estimateFalImageCost(gpt2, { aspectRatio: "1:1", size: "1K" }, 1, 0)).toBeCloseTo(0.211);
    expect(estimateFalImageCost(gpt2, { aspectRatio: "3:2", size: "1K" }, 2, 0)).toBeCloseTo(0.33);
    expect(estimateFalImageCost(image("fal/flux-kontext-pro"), { aspectRatio: "auto", size: "1K" }, 3, 1)).toBeCloseTo(0.12);
  });

  it("Seedream 5.5: by size, plus $0.012 for each reference image of every image made", () => {
    const m = image("bytedance-seed/seedream-5-5");
    expect(estimateFalImageCost(m, { aspectRatio: "16:9", size: "1K" }, 1, 0)).toBeCloseTo(0.03);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "2K" }, 2, 0)).toBeCloseTo(0.081);
    // fal's own examples, with two references: one image at 1.5K (the 1K rate) $0.054, two at 2K $0.129.
    expect(estimateFalImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 2)).toBeCloseTo(0.054);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "2K" }, 2, 2)).toBeCloseTo(0.129);
  });

  it("Kling Image 4.0: $0.063 an image at 2K, references not billed; no estimate at 4K", () => {
    const m = image("fal/kling-image-v4");
    expect(estimateFalImageCost(m, { aspectRatio: "16:9", size: "2K" }, 1, 0)).toBeCloseTo(0.063);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "2K" }, 4, 3)).toBeCloseTo(0.252);
    expect(estimateFalImageCost(m, { aspectRatio: "1:1", size: "4K" }, 1, 0)).toBeUndefined();
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "4K" }, 2, 2)).toBeUndefined();
  });

  it("Ideogram 4.6: $0.06 an image at medium, on both endpoints, references not billed", () => {
    const m = image("fal/ideogram-4.6");
    expect(estimateFalImageCost(m, { aspectRatio: "16:9", size: "1K" }, 1, 0)).toBeCloseTo(0.06);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "1K" }, 4, 0)).toBeCloseTo(0.24);
    expect(estimateFalImageCost(m, { aspectRatio: "21:9", size: "1K" }, 2, 1)).toBeCloseTo(0.12);
  });

  it("Qwen Image 3.5: $0.012 an image at 1K and $0.024 at 2K, whatever the ratio; edits add $0.008 for each reference", () => {
    const m = image("fal/qwen-image-3.5");
    expect(estimateFalImageCost(m, { aspectRatio: "16:9", size: "1K" }, 1, 0)).toBeCloseTo(0.012);
    expect(estimateFalImageCost(m, { aspectRatio: "21:9", size: "2K" }, 1, 0)).toBeCloseTo(0.024);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "2K" }, 4, 0)).toBeCloseTo(0.096);
    expect(estimateFalImageCost(m, { aspectRatio: "4:5", size: "1K" }, 2, 3)).toBeCloseTo((0.012 + 3 * 0.008) * 2);
    // An `auto` edit sends no size and is estimated at the size picked; fal bills its 2K rate when the model renders above 2.25 MP.
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "1K" }, 1, 1)).toBeCloseTo(0.02);
  });

  it("FLUX 3.1 Image: by resolution only, whatever the ratio or the number of references", () => {
    const m = image("black-forest-labs/flux-3-1-image");
    expect(estimateFalImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 0)).toBeCloseTo(0.03);
    expect(estimateFalImageCost(m, { aspectRatio: "21:9", size: "2K" }, 2, 0)).toBeCloseTo(0.12);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "4K" }, 1, 0)).toBeCloseTo(0.28);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "4K" }, 1, 8)).toBeCloseTo(0.28);
  });

  it("Muse Image 2: $0.01 an image on both endpoints, whatever the ratio or the number of references", () => {
    const m = image("meta/muse-image-2");
    expect(estimateFalImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 0)).toBeCloseTo(0.01);
    expect(estimateFalImageCost(m, { aspectRatio: "auto", size: "1K" }, 4, 0)).toBeCloseTo(0.04);
    expect(estimateFalImageCost(m, { aspectRatio: "21:9", size: "1K" }, 1, 8)).toBeCloseTo(0.01);
    expect(estimateFalImageCost(m, { aspectRatio: "4:5", size: "1K" }, 2, 3)).toBeCloseTo(0.02);
  });

  it("per started megapixel of 1024 x 1024", () => {
    const dev = image("fal/flux-dev");
    expect(estimateFalImageCost(dev, { aspectRatio: "1:1", size: "1K" }, 4, 0)).toBeCloseTo(0.1);
    expect(estimateFalImageCost(dev, { aspectRatio: "16:9", size: "1K" }, 1, 0)).toBeCloseTo(0.025);
    expect(estimateFalImageCost(image("fal/flux-schnell"), { aspectRatio: "auto", size: "1K" }, 1, 0)).toBeCloseTo(0.003);
    expect(estimateFalImageCost(dev, { aspectRatio: "1:1", size: "1K" }, 1, 1)).toBeUndefined();
  });
});
