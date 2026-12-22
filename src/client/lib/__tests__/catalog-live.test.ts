/** Merging OpenRouter's live catalogs into the curated one: prices, options, discovery, quirks. */
import { describe, expect, it } from "vitest";
import { findImageModel, findVideoModel } from "@shared/models";
import { buildImageModel, buildVideoModel, displayName, minimumUsd, perSecondUsd } from "../catalog";
import { parseImageSpec, parseVideoSpec, type LiveImageSpec, type LiveVideoSpec } from "../openrouter";
import IMAGES_MODELS from "../../__tests__/fixtures/images-models.json";
import VIDEOS_MODELS from "../../__tests__/fixtures/videos-models.json";

const videoSpec = (id: string): LiveVideoSpec => {
  const row = (VIDEOS_MODELS.data as Record<string, unknown>[]).find((r) => r.id === id);
  if (!row) throw new Error(`fixture has no ${id}`);
  return parseVideoSpec(row);
};
/** Kling 3.0 Pro's SKUs, from before OpenRouter delisted it (Dec 2026): a flat price, and a dearer one with audio. */
const KLING_V3_PRO_SKUS = {
  duration_seconds: "0.112",
  duration_seconds_with_audio: "0.168",
  image_to_video_duration_seconds_1080p: "0.112",
  image_to_video_duration_seconds_720p: "0.112",
  text_to_video_duration_seconds_1080p: "0.112",
  text_to_video_duration_seconds_480p: "0.112",
  text_to_video_duration_seconds_720p: "0.112",
};
/** Wan 2.6's SKUs, from before OpenRouter delisted it (Dec 2026): prices per mode and resolution only. */
const WAN_2_6_SKUS = {
  image_to_video_duration_seconds_1080p: "0.15",
  image_to_video_duration_seconds_720p: "0.10",
  text_to_video_duration_seconds_1080p: "0.12",
  text_to_video_duration_seconds_480p: "0.04",
  text_to_video_duration_seconds_720p: "0.08",
};
const imageSpec = (id: string): LiveImageSpec => {
  const row = (IMAGES_MODELS.data as Record<string, unknown>[]).find((r) => r.id === id);
  if (!row) throw new Error(`fixture has no ${id}`);
  return parseImageSpec(row);
};

describe("perSecondUsd", () => {
  it("reads every SKU shape OpenRouter uses", () => {
    expect(perSecondUsd(videoSpec("google/veo-3.1").pricing, "1080p")).toBe(0.4); // with audio, flat
    expect(perSecondUsd(videoSpec("google/veo-3.1").pricing, "4K")).toBe(0.6); // with audio, per resolution
    expect(perSecondUsd(videoSpec("google/veo-3.1-fast").pricing, "720p")).toBe(0.1);
    expect(perSecondUsd(KLING_V3_PRO_SKUS, "720p")).toBe(0.168); // audio is on by default
    expect(perSecondUsd(videoSpec("minimax/hailuo-3-max").pricing, "480p")).toBe(0.05);
    expect(perSecondUsd(videoSpec("minimax/hailuo-3").pricing, "2K")).toBe(0.13); // flat
    expect(perSecondUsd(videoSpec("x-ai/grok-imagine-video-1.5").pricing, "1080p")).toBe(0.25); // cents
    expect(perSecondUsd(videoSpec("black-forest-labs/flux-3-video").pricing, "1080p")).toBe(0.29); // cents
    expect(perSecondUsd(WAN_2_6_SKUS, "720p")).toBe(0.08); // text-to-video reference
    expect(perSecondUsd(videoSpec("alibaba/happywan").pricing, "1080p")).toBe(0.2); // not its `input_video_seconds_*` rate
    expect(perSecondUsd(videoSpec("alibaba/happywan-prime").pricing, "1080p")).toBe(0.28); // not its lower `input_video_seconds_*` rate (0.168)
    expect(perSecondUsd(videoSpec("black-forest-labs/flux-3-1-video").pricing, "1080p")).toBeUndefined(); // SKUs named by quality: the curated price stands
    expect(perSecondUsd(videoSpec("meta/muse-video-2").pricing, "720p")).toBe(0.08); // `video_output_seconds_720p`, not the input-video rate
    expect(perSecondUsd({ video_input_seconds: "0.08" }, "720p")).toBeUndefined(); // reference videos, never the clip
    // Seedance is priced per video token: 1280×720×24/1024 tokens a second at 720p.
    expect(perSecondUsd(videoSpec("bytedance/seedance-2.5").pricing, "720p")).toBeCloseTo(0.2311, 4);
    expect(perSecondUsd(videoSpec("bytedance/seedance-2.0").pricing, "4K")).toBeCloseTo(0.7776, 4);
    // Seedance 2.6: `video_tokens` at 720p, its own rates at 1080p and 4K (`video_tokens_4k`), never the video-input ones.
    expect(perSecondUsd(videoSpec("bytedance/seedance-2.6").pricing, "720p")).toBe(0.2527);
    expect(perSecondUsd(videoSpec("bytedance/seedance-2.6").pricing, "1080p")).toBe(0.6221);
    expect(perSecondUsd(videoSpec("bytedance/seedance-2.6").pricing, "4K")).toBe(1.0109);
    expect(perSecondUsd({}, "720p")).toBeUndefined();
    expect(perSecondUsd({ duration_seconds: "free" }, "720p")).toBeUndefined();
  });

  it("reads the price without audio where OpenRouter lists one, a resolution's own price first", () => {
    expect(perSecondUsd(KLING_V3_PRO_SKUS, "720p", false)).toBe(0.112);
    expect(perSecondUsd(videoSpec("google/veo-3.1").pricing, "1080p", false)).toBe(0.2);
    expect(perSecondUsd(videoSpec("google/veo-3.1").pricing, "4K", false)).toBe(0.4);
    expect(perSecondUsd(videoSpec("google/veo-3.1-fast").pricing, "720p", false)).toBe(0.08);
    // Seedance 1.5 Pro's video tokens, from before OpenRouter retired it (11 Nov 2026): half the price without audio.
    expect(perSecondUsd({ video_tokens: "0.0000024", video_tokens_without_audio: "0.0000012" }, "720p", false)).toBeCloseTo(0.0259, 4);
    expect(perSecondUsd(videoSpec("minimax/hailuo-3").pricing, "2K", false)).toBe(0.13); // one price either way
  });
});

describe("buildVideoModel", () => {
  it("HappyWan: OpenRouter's options match the curated ones (2–45 s, 21:9, both frames), priced on the output alone", () => {
    const m = buildVideoModel(videoSpec("alibaba/happywan"), findVideoModel("alibaba/happywan"));
    const curated = findVideoModel("alibaba/happywan");
    expect(m).toMatchObject({ durations: curated?.durations, defaultDuration: 5, defaultResolution: "1080p", resolutions: ["480p", "720p", "1080p"] });
    expect(m.aspectRatios).toEqual(curated?.aspectRatios);
    expect(m.caps).toEqual(curated?.caps);
    expect(m.estCostPerSecUsd).toEqual({ "480p": 0.05, "720p": 0.1, "1080p": 0.2 });
    expect(m.estCostPerSecNoAudioUsd).toBeUndefined();
    expect(m.kie && m.apimart && m.fal && m.revana).toBeTruthy();
  });

  it("HappyWan Prime: OpenRouter's options match the curated ones, priced on the output alone", () => {
    const curated = findVideoModel("alibaba/happywan-prime");
    const m = buildVideoModel(videoSpec("alibaba/happywan-prime"), curated);
    expect(m).toMatchObject({ durations: curated?.durations, defaultDuration: 5, defaultResolution: "1080p", resolutions: ["480p", "720p", "1080p"] });
    expect(m.aspectRatios).toEqual(curated?.aspectRatios);
    expect(m.caps).toEqual(curated?.caps);
    expect(m.estCostPerSecUsd).toEqual({ "480p": 0.068, "720p": 0.14, "1080p": 0.28 });
    expect(m.estCostPerSecNoAudioUsd).toBeUndefined();
    expect(m.kie && m.apimart && m.fal && m.revana && m.replicate).toBeTruthy();
  });

  it("FLUX 3.1 Video: OpenRouter's options match the curated ones (2:1 dropped), and the curated price stands", () => {
    const curated = findVideoModel("black-forest-labs/flux-3-1-video");
    const m = buildVideoModel(videoSpec("black-forest-labs/flux-3-1-video"), curated);
    expect(m).toMatchObject({ durations: curated?.durations, defaultDuration: 5, defaultResolution: "1080p", resolutions: ["720p", "1080p", "2K", "4K"] });
    expect(m.aspectRatios).toEqual(curated?.aspectRatios);
    expect(m.caps).toEqual(curated?.caps);
    expect(m.estCostPerSecUsd).toEqual({ "720p": 0.12, "1080p": 0.22, "2K": 0.28, "4K": 0.41 });
    expect(m.estCostPerSecReferenceUsd).toEqual({ "720p": 0.13, "1080p": 0.23, "2K": 0.3, "4K": 0.44 });
    expect(m.estCostPerSecNoAudioUsd).toBeUndefined();
    expect(m.fal?.referenceToVideo).toBe("blackforestlabs/flux-3.1/reference-to-video");
  });

  it("Muse Video 2: OpenRouter lists no frames, so the curated first frame (fal's) stands; the price is OpenRouter's", () => {
    const curated = findVideoModel("meta/muse-video-2");
    const spec = videoSpec("meta/muse-video-2");
    expect(spec.frames).toEqual([]);
    const m = buildVideoModel(spec, curated);
    expect(m).toMatchObject({ durations: { min: 4, max: 30, step: 1 }, defaultDuration: 5, resolutions: ["720p"], defaultResolution: "720p", framesOffOpenRouter: true });
    expect(m.aspectRatios).toEqual(curated?.aspectRatios);
    expect(m.caps).toEqual(curated?.caps);
    expect(m.caps).toMatchObject({ imageToVideo: true, lastFrame: false });
    expect(m.hidden).toBeUndefined();
    expect(m.estCostPerSecUsd).toEqual({ "720p": 0.08 });
    expect(m.estCostPerSecNoAudioUsd).toBeUndefined();
    // The live rate wins over the curated one.
    expect(buildVideoModel({ ...spec, pricing: { video_output_seconds_720p: "0.1" } }, curated).estCostPerSecUsd).toEqual({ "720p": 0.1 });
    // Once OpenRouter lists frames, they are the model's, on OpenRouter too.
    const framed = buildVideoModel({ ...spec, frames: ["first_frame", "last_frame"] }, curated);
    expect(framed.caps).toMatchObject({ imageToVideo: true, lastFrame: true });
    expect(framed.framesOffOpenRouter).toBeUndefined();
    // A model without the flag takes OpenRouter's frames as they are.
    const flux = findVideoModel("black-forest-labs/flux-3-1-video");
    expect(buildVideoModel({ ...videoSpec("black-forest-labs/flux-3-1-video"), frames: [] }, flux).caps.imageToVideo).toBe(false);
  });

  it("Seedance 2.6: OpenRouter's options match the curated ones (its `-1` duration dropped), at OpenRouter's token price", () => {
    const curated = findVideoModel("bytedance/seedance-2.6");
    const spec = videoSpec("bytedance/seedance-2.6");
    const m = buildVideoModel(spec, curated);
    expect(m).toMatchObject({ durations: { min: 4, max: 30, step: 1 }, defaultDuration: 5, resolutions: ["720p", "1080p", "4K"], defaultResolution: "720p" });
    expect(m.aspectRatios).toEqual(curated?.aspectRatios);
    expect(m.caps).toEqual(curated?.caps);
    expect(m.estCostPerSecUsd).toEqual(curated?.estCostPerSecUsd);
    // The same price without sound.
    expect(m.estCostPerSecNoAudioUsd).toBeUndefined();
    expect(m.hidden ?? m.discovered).toBeUndefined();
  });

  it("keeps a no-audio price only where it is lower than the price with audio", () => {
    expect(buildVideoModel(videoSpec("google/veo-3.1-fast"), findVideoModel("google/veo-3.1-fast")).estCostPerSecNoAudioUsd).toEqual({ "720p": 0.08, "1080p": 0.1, "4K": 0.25 });
    expect(buildVideoModel(videoSpec("google/veo-3.1"), findVideoModel("google/veo-3.1")).estCostPerSecNoAudioUsd).toEqual({ "720p": 0.2, "1080p": 0.2, "4K": 0.4 });
    expect(buildVideoModel(videoSpec("bytedance/seedance-2.5"), findVideoModel("bytedance/seedance-2.5")).estCostPerSecNoAudioUsd).toBeUndefined();
  });

  it("keeps a curated editor's own options (OpenRouter lists none) and takes OpenRouter's price and minimum", () => {
    const flux = buildVideoModel(videoSpec("black-forest-labs/flux-video-edit"), findVideoModel("black-forest-labs/flux-video-edit"));
    expect(flux).toMatchObject({ caps: { videoEdit: true }, resolutions: ["720p"], estCostPerSecUsd: { "720p": 0.03 }, editSource: { maxSec: 15, maxMb: 50 } });
    expect(flux.hidden).toBeFalsy();
    expect(flux.minCostUsd).toBeUndefined();
    const aleph = buildVideoModel(videoSpec("runway/aleph-2"), findVideoModel("runway/aleph-2"));
    expect(aleph).toMatchObject({ caps: { videoEdit: true }, estCostPerSecUsd: { "720p": 0.28 }, minCostUsd: 0.56 });
    expect(minimumUsd({ minimum_cents_per_generation: "56" })).toBe(0.56);
    expect(minimumUsd({ cents_per_second_output: "28" })).toBeUndefined();
  });

  it("keeps the curated presentation and quirks but takes OpenRouter's options and prices", () => {
    const curated = findVideoModel("bytedance/seedance-2.0");
    if (!curated) throw new Error("catalog changed");
    const stale = { ...curated, resolutions: ["1080p" as const], estCostPerSecUsd: { "1080p": 9 }, caps: { ...curated.caps, audio: false, lastFrame: false } };
    const m = buildVideoModel(videoSpec("bytedance/seedance-2.0"), stale);
    expect(m).toMatchObject({ name: "Seedance 2.0", featured: true, omitAspectRatioOnI2v: true, verified: true });
    expect(m.caps).toMatchObject({ realFaces: false, audio: true, lastFrame: true, imageToVideo: true });
    expect(m.resolutions).toEqual(["480p", "720p", "1080p", "4K"]);
    expect(m.estCostPerSecUsd["1080p"]).toBeCloseTo(0.3742, 4);
    expect(m.defaultResolution).toBe("1080p");
    expect(m.durations).toEqual({ min: 4, max: 15, step: 1 });
  });

  it("keeps a non-contiguous duration list and picks defaults the model accepts", () => {
    const m = buildVideoModel(videoSpec("minimax/hailuo-2.3"));
    expect(m.durations).toEqual({ options: [6, 10] });
    expect(m.defaultDuration).toBe(6);
    expect(m.defaultResolution).toBe("1080p");
    const veo = buildVideoModel({ ...videoSpec("google/veo-3.1"), durations: [4, 6, 8] });
    expect(veo.durations).toEqual({ options: [4, 6, 8] });
    expect(veo.defaultDuration).toBe(4); // nearest to 5; a tie keeps the first
  });

  it("hides what the app cannot drive and names discovered models without the vendor prefix", () => {
    expect(buildVideoModel(videoSpec("black-forest-labs/flux-video-edit")).hidden).toBe(true); // an editor the app has no entry for
    // A curated upscaler is offered, not hidden.
    expect(buildVideoModel(videoSpec("black-forest-labs/flux-video-upscale"), findVideoModel("black-forest-labs/flux-video-upscale")).hidden).toBeFalsy();
    expect(buildVideoModel(videoSpec("heygen/avatar-iv"), findVideoModel("heygen/avatar-iv")).hidden).toBe(true);
    const lite = buildVideoModel(videoSpec("x-ai/grok-imagine-video-1.5-lite"));
    expect(lite).toMatchObject({ name: "Grok Imagine Video 1.5 Lite", provider: "x-ai", discovered: true });
    expect(lite.hidden).toBeFalsy();
    expect(displayName({ id: "a/b-1", name: "Vendor: Model One" })).toBe("Model One");
    expect(displayName({ id: "a/b-1" })).toBe("b-1");
  });
});

describe("buildImageModel", () => {
  it("leaves curated chat and images-endpoint models on their verified options", () => {
    const pro = findImageModel("google/gemini-3-pro-image");
    const krea = findImageModel("krea/krea-2-large");
    if (!pro || !krea) throw new Error("catalog changed");
    expect(buildImageModel(imageSpec("google/gemini-3-pro-image"), pro)).toBe(pro);
    expect(buildImageModel(imageSpec("krea/krea-2-large"), krea)).toBe(krea);
  });

  it.each([
    ["openai/gpt-image-2.6-flare", "GPT Image 2.6 Flare", ["new", "fast"]],
    ["openai/gpt-image-2.6-sunburst", "GPT Image 2.6 Sunburst", ["new", "pro"]],
  ] as const)("%s: a curated native model takes the catalog's options and keeps its name, badges and other providers' routes", (id, name, badges) => {
    const curated = findImageModel(id);
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec(id), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name,
      badges,
      verified: false,
      sizes: ["1K"],
      supportsImageSize: false,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      estCostUsd: {},
      fal: curated.fal,
      apimart: curated.apimart,
    });
    expect(m?.kie).toEqual(curated.kie);
    expect(m?.discovered).toBeUndefined();
    // The curated ratios are OpenRouter's, so the picker does not change when the catalog arrives.
    expect(new Set(m?.aspectRatios)).toEqual(new Set(curated.aspectRatios));
  });

  it("MiniMax H3 Image: a curated native model with the catalog's 1K / 2K / 4K, every ratio the app has, and its fal, kie.ai and APIMart routes", () => {
    const curated = findImageModel("minimax/minimax-h3-image");
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec("minimax/minimax-h3-image"), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name: "MiniMax H3 Image",
      provider: "minimax",
      badges: ["new"],
      verified: false,
      sizes: ["1K", "2K", "4K"],
      supportsImageSize: true,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      estCostUsd: {},
      fal: curated.fal,
      kie: curated.kie,
      apimart: curated.apimart,
    });
    expect(m?.discovered).toBeUndefined();
    // The catalog's extra ratios (1:2, 2.35:1, 9:19.5 and more) are dropped; the ones the app has match the curated list.
    expect(new Set(m?.aspectRatios)).toEqual(new Set(curated.aspectRatios));
  });

  it("Seedream 5.5: a curated native model under OpenRouter's slug, with the catalog's 1K / 2K, its price and its fal, kie.ai and APIMart routes", () => {
    const curated = findImageModel("bytedance-seed/seedream-5-5");
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec("bytedance-seed/seedream-5-5"), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name: "Seedream 5.5",
      provider: "bytedance",
      badges: ["new"],
      verified: false,
      sizes: ["1K", "2K"],
      supportsImageSize: true,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      estCostUsd: { "1K": 0.02, "2K": 0.035 },
      estCostPerReferenceUsd: 0.008,
      fal: curated.fal,
      kie: curated.kie,
      apimart: curated.apimart,
    });
    expect(m?.discovered).toBeUndefined();
    // The catalog's 1.5K and extra ratios (1:2, 9:19.5 and more) are dropped; the ones the app has match the curated list.
    expect(new Set(m?.aspectRatios)).toEqual(new Set(curated.aspectRatios));
  });

  it("MAI-Image-2.7: a curated native model at 1K (the catalog lists no resolution), 5 references, and its fal route", () => {
    const curated = findImageModel("microsoft/mai-image-2.7");
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec("microsoft/mai-image-2.7"), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name: "MAI-Image-2.7",
      provider: "microsoft",
      badges: ["new"],
      verified: false,
      sizes: ["1K"],
      supportsImageSize: false,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 5 },
      estCostUsd: {},
      fal: curated.fal,
    });
    expect(m?.discovered).toBeUndefined();
    expect(m?.kie).toBeUndefined();
    expect(m?.apimart).toBeUndefined();
    // The curated options are OpenRouter's, so the picker does not change when the catalog arrives.
    expect(m?.aspectRatios).toEqual(curated.aspectRatios);
    expect(m?.caps).toEqual(curated.caps);
  });

  it("FLUX 3.1 Image: a curated native model with the catalog's 1K / 2K / 4K, 8 of its 10 references, its price, quality and fal route", () => {
    const curated = findImageModel("black-forest-labs/flux-3-1-image");
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec("black-forest-labs/flux-3-1-image"), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name: "FLUX 3.1 Image",
      provider: "black-forest-labs",
      badges: ["new"],
      verified: false,
      sizes: ["1K", "2K", "4K"],
      supportsImageSize: true,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      estCostUsd: { "1K": 0.015, "2K": 0.03, "4K": 0.14 },
      nativeQuality: "high",
      fal: curated.fal,
    });
    expect(m?.discovered).toBeUndefined();
    expect(m?.kie ?? m?.apimart).toBeUndefined();
    // The catalog's 1.5K / 2.5K / 3.5K and extra ratios (2:1, 7:5, 5:7, 1:2, 9:21) are dropped; the rest match the curated list.
    expect(new Set(m?.aspectRatios)).toEqual(new Set(curated.aspectRatios));
    expect(m?.caps).toEqual(curated.caps);
  });

  it("Nano Banana 3: a curated native model with the catalog's 1K / 2K / 4K, 8 of its 14 references, its price and other routes", () => {
    const curated = findImageModel("google/gemini-nano-banana-3");
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec("google/gemini-nano-banana-3"), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name: "Nano Banana 3",
      provider: "google",
      badges: ["new"],
      verified: false,
      sizes: ["1K", "2K", "4K"],
      supportsImageSize: true,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      estCostUsd: { "1K": 0.0336, "2K": 0.0504, "4K": 0.1134 },
      fal: curated.fal,
      apimart: curated.apimart,
      revana: curated.revana,
      replicate: curated.replicate,
      kie: curated.kie,
    });
    expect(m?.discovered).toBeUndefined();
    // The catalog's 1:4, 4:1, 1:8 and 8:1 are dropped; `auto` is added; the rest match the curated list.
    expect(new Set(m?.aspectRatios)).toEqual(new Set(curated.aspectRatios));
    expect(m?.caps).toEqual(curated.caps);
  });

  it("Muse Image 2: a curated native model at 1K (the catalog lists no resolution) that keeps its 1K price, 8 of its 10 references, and its fal route", () => {
    const curated = findImageModel("meta/muse-image-2");
    if (!curated) throw new Error("catalog changed");
    const m = buildImageModel(imageSpec("meta/muse-image-2"), curated);
    expect(m).toMatchObject({
      endpoint: "native",
      name: "Muse Image 2",
      provider: "meta",
      badges: ["new"],
      verified: false,
      sizes: ["1K"],
      supportsImageSize: false,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      fal: curated.fal,
    });
    // OpenRouter's $0.01 an image stays: the price is kept for the 1K the model falls back to, not dropped with the
    // catalog's (empty) resolution list.
    expect(m?.estCostUsd).toEqual({ "1K": 0.01 });
    expect(m?.discovered).toBeUndefined();
    expect(m?.kie ?? m?.apimart ?? m?.revana ?? m?.replicate).toBeUndefined();
    // The catalog's extra ratios (1:2, 9:19.5, 2.35:1 and more) are dropped; `auto` is added; the rest match the curated list.
    expect(m?.aspectRatios).toEqual(curated.aspectRatios);
    expect(m?.caps).toEqual(curated.caps);
  });

  it("builds a native model from the catalog: ratios, sizes, reference limits", () => {
    const m = buildImageModel(imageSpec("bytedance-seed/seedream-5-0-pro"));
    expect(m).toMatchObject({
      endpoint: "native",
      provider: "bytedance",
      name: expect.stringContaining("Seedream"),
      sizes: ["1K", "2K"],
      supportsImageSize: true,
      caps: { textToImage: true, imageToImage: true, maxReferenceImages: 8 },
      estCostUsd: {},
    });
    expect(m?.aspectRatios[0]).toBe("auto");
    expect(m?.aspectRatios).toContain("21:9");
    expect(m?.aspectRatios).not.toContain("9:19.5"); // not an option the app knows
    const flat = buildImageModel(imageSpec("meta/muse-image"));
    expect(flat).toMatchObject({ aspectRatios: ["auto"], sizes: ["1K"], supportsImageSize: false, caps: { imageToImage: false } });
  });

  it("drops vector-only and image-less models, and marks reference-only ones", () => {
    expect(buildImageModel(imageSpec("recraft/recraft-v4-vector"))).toBeUndefined();
    expect(buildImageModel({ ...imageSpec("meta/muse-image"), outputModalities: ["text"] })).toBeUndefined();
    expect(buildImageModel(imageSpec("recraft/recraft-v4-styles"))?.caps).toMatchObject({ textToImage: false, imageToImage: true });
    expect(buildImageModel(imageSpec("sourceful/riverflow-v2.5-fast"))).toBeDefined(); // jpeg only is fine
  });
});
