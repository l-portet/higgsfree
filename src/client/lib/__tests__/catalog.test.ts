/**
 * Catalog invariants (`src/shared/models.ts`): every offered option has a cost
 * estimate, defaults are among the allowed values, duration steppers are sane,
 * and every aspect ratio an images-endpoint model offers has a `size` mapping in
 * `payloads.ts`. Pure data checks, no server.
 */
import { describe, expect, it } from "vitest";
import {
  allowedDurations, DEFAULT_IMAGE_MODEL, DEFAULT_VIDEO_EDIT_MODEL, DEFAULT_VIDEO_MODEL, editedLength, estimateImageCost, estimateVideoCost, findImageModel,
  findVideoModel, IMAGE_ASPECT_RATIOS, IMAGE_MODELS, PROVIDER_LABEL, snapDuration, VIDEO_ASPECT_RATIOS, VIDEO_MODELS,
} from "@shared/models";
import { IMAGES_SIZE_BY_ASPECT } from "../payloads";
import { mediaReferenceProviders, modelProviders } from "../providers";

const VISIBLE_VIDEO = VIDEO_MODELS.filter((m) => !m.hidden);
const HIDDEN_VIDEO = VIDEO_MODELS.filter((m) => m.hidden);
// On OpenRouter but billed in tokens there, with no per-image price (read 5 Nov 2026; MAI-Image-2.7, 18 Nov 2026): no estimate rather than a guessed one.
const UNPRICED_IMAGE = new Set(["openai/gpt-image-2.6-flare", "openai/gpt-image-2.6-sunburst", "minimax/minimax-h3-image", "microsoft/mai-image-2.7"]);

describe("catalog shape", () => {
  it("has unique slugs and unique display names across image + video", () => {
    const ids = [...IMAGE_MODELS, ...VIDEO_MODELS].map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = [...IMAGE_MODELS, ...VIDEO_MODELS].map((m) => m.name);
    expect(new Set(names).size).toBe(names.length);
    for (const id of ids) expect(id, id).toMatch(/^[a-z0-9-]+\/[a-z0-9.-]+$/i);
  });

  it("uses only known providers, and every provider has a display label", () => {
    for (const m of [...IMAGE_MODELS, ...VIDEO_MODELS]) expect(PROVIDER_LABEL[m.provider], `${m.id} provider ${m.provider}`).toBeTruthy();
  });

  it("the default models exist, are visible and support text-to-* generation", () => {
    const image = findImageModel(DEFAULT_IMAGE_MODEL);
    expect(image?.caps.textToImage).toBe(true);
    const video = findVideoModel(DEFAULT_VIDEO_MODEL);
    expect(video?.hidden).toBeFalsy();
    expect(video?.caps.textToVideo).toBe(true);
  });
});

describe("image models", () => {
  it.each(IMAGE_MODELS.map((m) => [m.id, m] as const))("%s: sizes, ratios and costs are consistent", (_id, m) => {
    expect(m.sizes.length).toBeGreaterThan(0);
    expect(m.aspectRatios.length).toBeGreaterThan(0);
    expect(new Set(m.sizes).size).toBe(m.sizes.length);
    expect(new Set(m.aspectRatios).size).toBe(m.aspectRatios.length);
    for (const ar of m.aspectRatios) expect(IMAGE_ASPECT_RATIOS, `${m.id} lists unknown aspect ratio ${ar}`).toContain(ar);
    // fal publishes prices only to a signed-in key, so fal-only models carry no estimate.
    if (UNPRICED_IMAGE.has(m.id)) expect(m.estCostUsd, `${m.id} is listed as unpriced`).toEqual({});
    for (const size of m.offOpenRouter || UNPRICED_IMAGE.has(m.id) ? [] : m.sizes) {
      expect(m.estCostUsd, `${m.id} has no estCostUsd for size ${size}`).toHaveProperty(size);
      const cost = m.estCostUsd[size];
      expect(typeof cost).toBe("number");
      expect(cost).toBeGreaterThan(0);
      expect(estimateImageCost(m, size, 2)).toBeCloseTo((cost ?? 0) * 2, 10);
    }
    // No cost listed for a size the model does not offer (stale rows).
    for (const size of Object.keys(m.estCostUsd)) expect(m.sizes, `${m.id} prices unlisted size ${size}`).toContain(size);
    // Reference images: capability and count agree.
    expect(m.caps.maxReferenceImages >= 0).toBe(true);
    expect(m.caps.imageToImage, `${m.id} imageToImage vs maxReferenceImages`).toBe(m.caps.maxReferenceImages > 0);
    expect(m.caps.textToImage || m.caps.imageToImage).toBe(true);
  });

  it("every non-auto aspect ratio of an images-endpoint model maps to a `size` for /images/generations", () => {
    const imagesModels = IMAGE_MODELS.filter((m) => m.endpoint === "images");
    expect(imagesModels.length).toBeGreaterThan(0);
    for (const m of imagesModels) {
      for (const ar of m.aspectRatios) {
        if (ar === "auto") continue;
        expect(IMAGES_SIZE_BY_ASPECT[ar], `${m.id}: aspect ratio ${ar} has no entry in IMAGES_SIZE_BY_ASPECT`).toMatch(/^\d+x\d+$/);
      }
    }
    // And the map itself only names catalog ratios.
    for (const ar of Object.keys(IMAGES_SIZE_BY_ASPECT)) expect(IMAGE_ASPECT_RATIOS).toContain(ar);
  });

  it("chat-endpoint models that honour image_size list more than one size, or say they do not", () => {
    for (const m of IMAGE_MODELS.filter((x) => x.endpoint === "chat")) {
      if (m.sizes.length > 1) expect(m.supportsImageSize, `${m.id} offers ${m.sizes.join("/")} but ignores image_size`).toBe(true);
    }
  });
});

describe("video models (visible)", () => {
  it.each(VISIBLE_VIDEO.map((m) => [m.id, m] as const))("%s: resolutions, durations, defaults and costs are consistent", (_id, m) => {
    // fal-only models: no resolution choice on some endpoints, and no published price (see above).
    // Upscalers take a scale instead.
    if (!m.offOpenRouter && !m.caps.upscale) expect(m.resolutions.length).toBeGreaterThan(0);
    expect(new Set(m.resolutions).size).toBe(m.resolutions.length);
    expect(m.aspectRatios.length).toBeGreaterThan(0);
    for (const ar of m.aspectRatios) expect(VIDEO_ASPECT_RATIOS, `${m.id} lists unknown aspect ratio ${ar}`).toContain(ar);

    for (const res of m.offOpenRouter ? [] : m.resolutions) {
      expect(m.estCostPerSecUsd, `${m.id} has no estCostPerSecUsd for ${res}`).toHaveProperty(res);
      const per = m.estCostPerSecUsd[res];
      expect(typeof per).toBe("number");
      expect(per).toBeGreaterThan(0);
      expect(estimateVideoCost(m, 10, res)).toBeCloseTo((per ?? 0) * 10, 10);
    }
    for (const res of Object.keys(m.estCostPerSecUsd)) expect(m.resolutions, `${m.id} prices unlisted resolution ${res}`).toContain(res);
    for (const [res, per] of Object.entries(m.estCostPerSecNoAudioUsd ?? {})) {
      expect(m.caps.audio, `${m.id} has a no-audio price without audio`).toBe(true);
      expect(m.resolutions, `${m.id} prices unlisted resolution ${res} without audio`).toContain(res);
      expect(per, `${m.id} no-audio price at ${res}`).toBeLessThan(m.estCostPerSecUsd[res as keyof typeof m.estCostPerSecUsd] ?? 0);
    }

    if (m.defaultResolution !== undefined) expect(m.resolutions, `${m.id} defaultResolution ${m.defaultResolution}`).toContain(m.defaultResolution);
    // An upscaler's price follows the source's size and length (`lib/upscale.ts`), not a per-second rate.
    if (!m.offOpenRouter && !m.caps.upscale) expect(estimateVideoCost(m, m.defaultDuration), `${m.id} default cost`).toBeGreaterThan(0);

    const durations = allowedDurations(m);
    expect(durations.length).toBeGreaterThan(0);
    expect(durations, `${m.id} defaultDuration ${m.defaultDuration} not allowed (${durations.join(", ")})`).toContain(m.defaultDuration);
    expect(snapDuration(m, m.defaultDuration)).toBe(m.defaultDuration);
    for (const d of durations) {
      expect(Number.isInteger(d), `${m.id} duration ${d}`).toBe(true);
      expect(d).toBeGreaterThan(0);
    }
    if ("options" in m.durations) {
      expect(m.durations.options).toEqual([...m.durations.options].sort((a, b) => a - b));
      expect(new Set(m.durations.options).size).toBe(m.durations.options.length);
    } else {
      expect(m.durations.min).toBeGreaterThan(0);
      expect(m.durations.max).toBeGreaterThanOrEqual(m.durations.min);
      if (m.durations.step !== undefined) {
        expect(m.durations.step, `${m.id} durations.step`).toBeGreaterThanOrEqual(1);
        expect(Number.isInteger(m.durations.step)).toBe(true);
      }
      expect(durations[0]).toBe(m.durations.min);
      expect(durations.at(-1)).toBeLessThanOrEqual(m.durations.max);
    }
    expect(m.caps.textToVideo || m.caps.imageToVideo || m.caps.motionControl || m.caps.videoEdit, `${m.id} can generate nothing`).toBe(true);
    if (m.caps.videoEdit) {
      expect(Boolean(m.caps.textToVideo || m.caps.imageToVideo || m.caps.motionControl), `${m.id} edits and generates`).toBe(false);
      const { minSec, maxSec } = m.editSource ?? {};
      if (minSec !== undefined && maxSec !== undefined) expect(maxSec).toBeGreaterThan(minSec);
      if (m.editSource?.truncates) expect(maxSec, `${m.id} truncates without a maxSec`).toBeDefined();
    }
    if (m.caps.lastFrame) expect(m.caps.imageToVideo, `${m.id} lastFrame without imageToVideo`).toBe(true);
  });

  it("snapDuration picks the nearest allowed value and never leaves the range", () => {
    const seedance = findVideoModel("bytedance/seedance-2.5");
    const veo = findVideoModel("google/veo-3.1");
    if (!seedance || !veo) throw new Error("catalog changed");
    expect(snapDuration(seedance, 7.4)).toBe(7);
    expect(snapDuration(seedance, 0)).toBe(seedance.durations && "min" in seedance.durations ? seedance.durations.min : 4);
    expect(snapDuration(seedance, 999)).toBe(30);
    expect(snapDuration(veo, 5)).toBe(4); // ties resolve to the first listed option
    expect(snapDuration(veo, 7.5)).toBe(8);
  });
});

describe("estimateVideoCost", () => {
  it("takes the no-audio price only when the sound is off", () => {
    const veo = findVideoModel("google/veo-3.1");
    if (!veo) throw new Error("catalog changed");
    expect(estimateVideoCost(veo, 8, "1080p", false)).toBeCloseTo(1.6);
    expect(estimateVideoCost(veo, 8, "1080p", true)).toBeCloseTo(3.2);
    expect(estimateVideoCost(veo, 8, "1080p")).toBeCloseTo(3.2);
  });
});

describe("video editing", () => {
  it("the default editor exists, is visible and runs on both providers", () => {
    const m = findVideoModel(DEFAULT_VIDEO_EDIT_MODEL);
    expect(m?.caps.videoEdit).toBe(true);
    expect(m?.hidden).toBeFalsy();
    expect(m?.offOpenRouter).toBeFalsy();
    expect(m?.fal?.edit).toBeTruthy();
  });

  it("an edit is as long as its source, or as much of it as the model keeps", () => {
    const flux = findVideoModel("black-forest-labs/flux-video-edit");
    const grok = findVideoModel("fal/grok-imagine-edit");
    if (!flux || !grok) throw new Error("catalog changed");
    expect(editedLength(flux, 12.4)).toBe(12.4);
    expect(editedLength(grok, 12.4)).toBe(8);
    expect(editedLength(grok, 5)).toBe(5);
  });

  it("applies the provider's minimum charge (Runway Aleph 2: $0.56)", () => {
    const aleph = findVideoModel("runway/aleph-2");
    if (!aleph) throw new Error("catalog changed");
    expect(estimateVideoCost(aleph, 1)).toBeCloseTo(0.56);
    expect(estimateVideoCost(aleph, 10)).toBeCloseTo(2.8);
  });
});

describe("video models (hidden)", () => {
  it("are unusable from the UI and carry no cost table, so they are not priced", () => {
    expect(HIDDEN_VIDEO.length).toBeGreaterThan(0);
    for (const m of HIDDEN_VIDEO) {
      expect(m.caps.textToVideo || m.caps.imageToVideo, `${m.id} is hidden but generates from text/image`).toBe(false);
      expect(allowedDurations(m)).toContain(m.defaultDuration);
      if (m.defaultResolution !== undefined) expect(m.resolutions).toContain(m.defaultResolution);
      // Hidden entries list resolutions without prices (empty estCostPerSecUsd); the estimate must degrade to undefined, not NaN.
      expect(estimateVideoCost(m, m.defaultDuration)).toBeUndefined();
    }
  });
});

describe("fal routes", () => {
  it("every model off OpenRouter has a route, and every fal route covers what the model offers", () => {
    for (const m of IMAGE_MODELS) {
      // GPT Image 2.6 is only on APIMart, GPT Image 2.6 Economy only on kie.ai, GPT Image 1.5 only on Replicate.
      if (m.offOpenRouter) {
        expect(m.fal ?? m.kie ?? m.apimart ?? m.revana ?? m.replicate, `${m.id} is off OpenRouter without a route`).toBeDefined();
        expect(m.endpoint).toBe("fal");
      }
      if (!m.fal) continue;
      if (m.caps.textToImage) expect(m.fal.textToImage, `${m.id} text-to-image endpoint`).toBeTruthy();
      if (m.caps.imageToImage) expect(m.fal.edit, `${m.id} edit endpoint`).toBeTruthy();
    }
    for (const m of VIDEO_MODELS.filter((v) => !v.hidden)) {
      if (m.offOpenRouter) expect(m.fal ?? m.kie ?? m.apimart ?? m.revana ?? m.bytedance ?? m.replicate, `${m.id} is off OpenRouter without a route`).toBeDefined();
      if (!m.fal) continue;
      if (m.caps.motionControl) {
        expect(m.fal.motionControl, `${m.id} motion-control endpoint`).toBeTruthy();
        expect(m.offOpenRouter).toBe(true);
        continue;
      }
      if (m.caps.videoEdit) {
        expect(m.fal.edit, `${m.id} video-edit endpoint`).toBeTruthy();
        if (m.fal.resolutions) for (const r of m.resolutions) expect(m.fal.resolutions[r], `${m.id} has no fal value for ${r}`).toBeTruthy();
        continue;
      }
      if (m.caps.textToVideo) expect(m.fal.textToVideo, `${m.id} text-to-video endpoint`).toBeTruthy();
      if (m.caps.imageToVideo) expect(m.fal.imageToVideo, `${m.id} image-to-video endpoint`).toBeTruthy();
      if (m.caps.lastFrame) expect(m.fal.endImage || Boolean(m.fal.firstLastFrameToVideo), `${m.id} last frame on fal`).toBe(true);
      if (m.fal.referenceToVideo) expect(m.caps.references, `${m.id} takes style references`).not.toBe(false);
      if (m.caps.audio && m.offOpenRouter) expect(m.fal.audio, `${m.id} audio field`).toBeTruthy();
      for (const r of m.fal.resolutions ? m.resolutions : []) {
        // A route that refuses what it does not map leaves that resolution to another provider (Kling 4.5's 480p, on kie.ai and APIMart).
        if (m.fal.refuseUnmapped && !m.fal.resolutions?.[r]) expect(m.kie ?? m.apimart ?? m.revana ?? m.replicate ?? m.wivy, `${m.id} at ${r} has no other provider`).toBeDefined();
        else expect(m.fal.resolutions?.[r], `${m.id} has no fal value for ${r}`).toBeTruthy();
      }
    }
    expect(VIDEO_MODELS.filter((m) => m.fal?.refuseUnmapped).map((m) => m.id)).toEqual(["fal/kling-v4.5"]);
  });

  it("Seedream 5.5 is on OpenRouter under its own slug, and on fal, kie.ai and APIMart, and is not verified", () => {
    const m = findImageModel("bytedance-seed/seedream-5-5");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("native");
    expect(m.offOpenRouter).toBeUndefined();
    expect(m.fal).toEqual({
      textToImage: "bytedance/seedream/v5.5/text-to-image",
      edit: "bytedance/seedream/v5.5/edit",
      refs: "image_urls",
      aspect: "image_size",
      scaledSize: true,
      autoSizes: { "1K": "auto_1K", "2K": "auto_2K" },
    });
    expect(m.kie).toEqual({ family: "seedream", model: "seedream/5-5-text-to-image", editModel: "seedream/5-5-image-to-image" });
    expect(m.apimart).toEqual({ family: "seedream", model: "seedream-5-5" });
    expect(m.revana).toBeUndefined();
    expect(m.verified).toBe(false);
    // OpenRouter bills each reference image on top: two images at 2K from three references.
    expect(estimateImageCost(m, "2K", 2, 3)).toBeCloseTo((0.035 + 3 * 0.008) * 2);
    expect(estimateImageCost(m, "1K", 1)).toBeCloseTo(0.02);
  });

  it("Ideogram 4.6 is fal-only, next to Ideogram 4.5, at 1K with one image to edit, and is not verified", () => {
    const m = findImageModel("fal/ideogram-4.6");
    if (!m) throw new Error("catalog changed");
    expect(findImageModel("fal/ideogram-4.5")?.fal?.textToImage).toBe("ideogram/v4.5");
    expect(m.endpoint).toBe("fal");
    expect(m.offOpenRouter).toBe(true);
    expect(m.provider).toBe("ideogram");
    expect(m.fal).toEqual({ textToImage: "ideogram/v4.6", edit: "ideogram/v4.6/edit", refs: "image_url", aspect: "image_size" });
    expect(m.kie ?? m.apimart ?? m.revana ?? m.replicate).toBeUndefined();
    expect(m.sizes).toEqual(["1K"]);
    expect(m.supportsImageSize).toBe(false);
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 1 });
    expect(m.aspectRatios).toEqual(IMAGE_ASPECT_RATIOS);
    expect(m.estCostUsd).toEqual({});
    expect(m.badges).toEqual(["new"]);
    expect(m.verified).toBe(false);
  });

  it("Kling Image 4.0 is on fal and kie.ai, not OpenRouter, at 2K or 4K, and is not verified", () => {
    const m = findImageModel("fal/kling-image-v4");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("fal");
    expect(m.offOpenRouter).toBe(true);
    expect(m.fal).toEqual({ textToImage: "kling/v4/text-to-image", edit: "kling/v4/image-to-image", refs: "image_urls", aspect: "aspect_ratio", resolution: true });
    expect(m.kie).toEqual({ family: "kling-image", model: "kling-4-0/image" });
    expect(m.apimart ?? m.revana ?? m.replicate).toBeUndefined();
    expect(m.sizes).toEqual(["2K", "4K"]);
    expect(m.supportsImageSize).toBe(true);
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 8 });
    expect(m.aspectRatios).not.toContain("4:5");
    expect(m.estCostUsd).toEqual({});
    expect(m.badges).toEqual(["new"]);
    expect(m.verified).toBe(false);
  });

  it("Qwen Image 3.5 is on fal and kie.ai, not OpenRouter, at 1K or 2K with every ratio, and is not verified", () => {
    const m = findImageModel("fal/qwen-image-3.5");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("fal");
    expect(m.offOpenRouter).toBe(true);
    expect(m.provider).toBe("qwen");
    expect(m.fal).toEqual({ textToImage: "alibaba/qwen-image-3.5/text-to-image", edit: "alibaba/qwen-image-3.5/edit", refs: "image_urls", aspect: "image_size", scaledSize: true, maxPixels: 2048 * 2048 });
    expect(m.kie).toEqual({ family: "qwen-image", model: "qwen3-5/text-to-image", editModel: "qwen3-5/image-to-image" });
    expect(m.apimart ?? m.revana ?? m.replicate).toBeUndefined();
    expect(m.sizes).toEqual(["1K", "2K"]);
    expect(m.supportsImageSize).toBe(true);
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 8 });
    expect(m.aspectRatios).toEqual(IMAGE_ASPECT_RATIOS);
    expect(m.estCostUsd).toEqual({});
    expect(m.badges).toEqual(["new"]);
    expect(m.featured).toBe(false);
    expect(m.verified).toBe(false);
  });

  it("GPT Image 2.6 Economy has a kie.ai route and no other, and is not verified", () => {
    const m = findImageModel("openai/gpt-image-2.6-economy");
    expect(m?.kie).toEqual({ family: "gpt-image-economy", model: "gpt-image-2-6/economy-text-to-image", editModel: "gpt-image-2-6/economy-image-to-image" });
    expect(m?.offOpenRouter).toBe(true);
    expect(m?.verified).toBe(false);
    expect(m?.fal ?? m?.apimart ?? m?.revana).toBeUndefined();
  });

  it("Seedance 1.5 Pro, retired by OpenRouter and fal, has an APIMart route and no other, no OpenRouter price, and is not verified", () => {
    const m = findVideoModel("bytedance/seedance-1-5-pro");
    expect(m?.apimart).toEqual({ family: "seedance15", model: "seedance-1-5-pro" });
    expect(m?.offOpenRouter).toBe(true);
    expect(m?.estCostPerSecUsd).toEqual({});
    expect(m?.estCostPerSecNoAudioUsd).toBeUndefined();
    expect(m?.verified).toBe(false);
    expect(m?.fal ?? m?.kie ?? m?.revana).toBeUndefined();
  });

  it("MiniMax H3 Image has OpenRouter, fal, kie.ai and APIMart routes, and is not verified", () => {
    const m = findImageModel("minimax/minimax-h3-image");
    expect(m?.endpoint).toBe("native");
    expect(m?.offOpenRouter).toBeUndefined();
    expect(m?.fal?.textToImage).toBe("minimax/h3-image/text-to-image");
    expect(m?.kie).toEqual({ family: "minimax-h3-image", model: "minimax-h3/text-to-image", editModel: "minimax-h3/image-edit" });
    expect(m?.apimart).toEqual({ family: "minimax-h3-image", model: "minimax-h3-image" });
    expect(m?.verified).toBe(false);
    expect(m?.revana).toBeUndefined();
  });

  it("MAI-Image-2.7 is on OpenRouter and fal (not kie.ai nor APIMart), at 1K with 5 references, unpriced, and is not verified", () => {
    const m = findImageModel("microsoft/mai-image-2.7");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("native");
    expect(m.offOpenRouter).toBeUndefined();
    expect(m.provider).toBe("microsoft");
    expect(m.fal).toEqual({
      textToImage: "microsoft/mai-image-2.7/text-to-image",
      edit: "microsoft/mai-image-2.7/edit",
      refs: "image_urls",
      aspect: "image_size",
      imageSizes: { "3:2": "landscape_3_2", "2:3": "portrait_3_2" },
    });
    expect(m.kie ?? m.apimart ?? m.revana).toBeUndefined();
    expect(m.sizes).toEqual(["1K"]);
    expect(m.supportsImageSize).toBe(false);
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 5 });
    expect(m.aspectRatios).toEqual(["auto", "1:1", "3:4", "4:3", "2:3", "3:2", "9:16", "16:9"]);
    expect(m.estCostUsd).toEqual({});
    expect(estimateImageCost(m, "1K", 1)).toBeUndefined();
    expect(m.badges).toEqual(["new"]);
    expect(m.verified).toBe(false);
  });

  it("FLUX 3.1 Image is on OpenRouter and fal (not kie.ai nor APIMart), at 1K / 2K / 4K with 8 of its 10 references, and is not verified", () => {
    const m = findImageModel("black-forest-labs/flux-3-1-image");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("native");
    expect(m.offOpenRouter).toBeUndefined();
    expect(m.provider).toBe("black-forest-labs");
    expect(m.fal).toEqual({
      textToImage: "blackforestlabs/flux-3.1/text-to-image",
      edit: "blackforestlabs/flux-3.1/edit-image",
      refs: "image_urls",
      aspect: "aspect_ratio",
      resolutions: { "1K": "1k", "2K": "2k", "4K": "4k" },
    });
    expect(m.kie ?? m.apimart ?? m.revana ?? m.replicate).toBeUndefined();
    expect(m.sizes).toEqual(["1K", "2K", "4K"]);
    expect(m.supportsImageSize).toBe(true);
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 8 });
    expect(m.aspectRatios).toEqual(IMAGE_ASPECT_RATIOS);
    // OpenRouter's `high` rates (its /endpoints, 4 Dec 2026), which every run there asks for; references are free.
    expect(m.nativeQuality).toBe("high");
    expect(estimateImageCost(m, "1K", 1)).toBeCloseTo(0.015);
    expect(estimateImageCost(m, "2K", 2, 3)).toBeCloseTo(0.06);
    expect(estimateImageCost(m, "4K", 1)).toBeCloseTo(0.14);
    expect(m.estCostPerReferenceUsd).toBeUndefined();
    expect(m.badges).toEqual(["new"]);
    expect(m.verified).toBe(false);
  });

  it("Muse Image 2 is on OpenRouter and fal (not kie.ai, APIMart, Revana nor Replicate), at 1K with 8 of its 10 references, $0.01 an image, and is not verified", () => {
    const m = findImageModel("meta/muse-image-2");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("native");
    expect(m.offOpenRouter).toBeUndefined();
    expect(m.provider).toBe("meta");
    expect(m.fal).toEqual({ textToImage: "meta/muse-image-2", edit: "meta/muse-image-2/edit", refs: "image_urls", aspect: "aspect_ratio" });
    // Revana lists it too on 17 Dec 2026 (`muse-image-2.0`), not routed.
    expect(m.kie ?? m.apimart ?? m.revana ?? m.replicate).toBeUndefined();
    expect(m.sizes).toEqual(["1K"]);
    expect(m.supportsImageSize).toBe(false);
    expect(m.nativeQuality).toBeUndefined();
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 8 });
    expect(m.aspectRatios).toEqual(IMAGE_ASPECT_RATIOS);
    // OpenRouter's flat $0.01 an image (its /endpoints, 17 Dec 2026); references are free.
    expect(estimateImageCost(m, "1K", 1)).toBeCloseTo(0.01);
    expect(estimateImageCost(m, "1K", 4, 8)).toBeCloseTo(0.04);
    expect(m.estCostPerReferenceUsd).toBeUndefined();
    expect(m.badges).toEqual(["new"]);
    expect(m.featured).toBe(false);
    expect(m.verified).toBe(false);
  });

  it("Nano Banana 3 is on OpenRouter, fal, kie.ai, APIMart, Revana and Replicate, at 1K / 2K / 4K with 8 of its 14 references, and is not verified", () => {
    const m = findImageModel("google/gemini-nano-banana-3");
    if (!m) throw new Error("catalog changed");
    expect(m.endpoint).toBe("native");
    expect(m.offOpenRouter).toBeUndefined();
    expect(m.provider).toBe("google");
    expect(m.fal).toEqual({ textToImage: "google/nano-banana-3", edit: "google/nano-banana-3/edit", refs: "image_urls", aspect: "aspect_ratio", resolution: true });
    expect(m.apimart).toEqual({ family: "gemini", model: "gemini-nano-banana-3" });
    expect(m.revana).toEqual({ model: "nano-banana-3" });
    expect(m.replicate).toEqual({ model: "google/nano-banana-3" });
    // kie.ai listed it on 10 Dec 2026, a day after the others: one model for text to image and edits.
    expect(m.kie).toEqual({ family: "nano-banana-3", model: "nano-banana-3" });
    expect(m.sizes).toEqual(["1K", "2K", "4K"]);
    expect(m.supportsImageSize).toBe(true);
    expect(m.caps).toEqual({ textToImage: true, imageToImage: true, maxReferenceImages: 8 });
    expect(m.aspectRatios).toEqual(IMAGE_ASPECT_RATIOS);
    // Google's per-image equivalent of OpenRouter's $30 per 1M output image tokens (9 Dec 2026); image output only.
    expect(estimateImageCost(m, "1K", 1)).toBeCloseTo(0.0336, 4);
    expect(estimateImageCost(m, "2K", 2, 3)).toBeCloseTo(0.1008, 4);
    expect(estimateImageCost(m, "4K", 1)).toBeCloseTo(0.1134, 4);
    expect(m.estCostPerReferenceUsd).toBeUndefined();
    expect(m.nativeQuality).toBeUndefined();
    expect(m.badges).toEqual(["new"]);
    expect(m.featured).toBe(false);
    expect(m.verified).toBe(false);
    // The default image model stays Nano Banana Pro.
    expect(DEFAULT_IMAGE_MODEL).toBe("google/gemini-3-pro-image");
  });

  it("PixVerse 6 Max has PixVerse 6's fal route on its own endpoints, next to kie.ai, APIMart and Revana, and is not verified", () => {
    const m = findVideoModel("pixverse/pixverse-v6-max");
    const v6 = findVideoModel("fal/pixverse-v6");
    expect(m?.fal).toEqual({ ...v6?.fal, textToVideo: "pixverse/v6/max/text-to-video", imageToVideo: "pixverse/v6/max/image-to-video" });
    expect(m?.kie && m.apimart && m.revana).toBeTruthy();
    expect(m?.offOpenRouter).toBe(true);
    expect(m?.verified).toBe(false);
  });

  it("PixVerse V7 is its own entry on fal, kie.ai, APIMart and Replicate (not Revana), 3–60 s up to 2K, a first frame only, and is not verified", () => {
    const m = findVideoModel("pixverse/pixverse-v7");
    expect(m).toMatchObject({ name: "PixVerse V7", provider: "pixverse", featured: false, verified: false, offOpenRouter: true, durations: { min: 3, max: 60 }, defaultDuration: 5, defaultResolution: "720p" });
    expect(m?.caps).toEqual({ textToVideo: true, imageToVideo: true, lastFrame: false, audio: true, references: false });
    expect(m?.resolutions).toEqual(["480p", "720p", "1080p", "2K"]);
    expect(m?.aspectRatios).toEqual(findVideoModel("pixverse/pixverse-v6-max")?.aspectRatios);
    expect(m?.fal).toMatchObject({ textToVideo: "pixverse/v7/text-to-video", imageToVideo: "pixverse/v7/image-to-video", audio: "generate_audio_switch" });
    expect(m?.fal?.referenceToVideo).toBeUndefined();
    expect(m?.kie).toEqual({ family: "pixverse7", model: "pixverse-v7/text-to-video", imageModel: "pixverse-v7/image-to-video" });
    expect(m?.apimart).toEqual({ family: "pixverse7", model: "pixverse-v7" });
    expect(m?.replicate).toEqual({ model: "pixverse/pixverse-v7" });
    expect(m?.revana).toBeUndefined();
    expect(m?.estCostPerSecUsd).toEqual({});
    expect(DEFAULT_VIDEO_MODEL).toBe("bytedance/seedance-2.5");
  });

  it("HappyWan is on OpenRouter, fal, kie.ai, APIMart and Revana (not Replicate), 2–45 s with a last frame, and is not verified", () => {
    const m = findVideoModel("alibaba/happywan");
    expect(m).toMatchObject({ name: "HappyWan", provider: "alibaba", verified: false, durations: { min: 2, max: 45 }, defaultResolution: "1080p" });
    expect(m?.estCostPerSecUsd).toEqual({ "480p": 0.05, "720p": 0.1, "1080p": 0.2 });
    expect(m?.caps).toEqual({ textToVideo: true, imageToVideo: true, lastFrame: true, audio: true, mediaReferences: { videos: 10, audios: 10, maxSec: 45 } });
    expect(m?.aspectRatios).toEqual(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]);
    expect(m?.fal).toMatchObject({ textToVideo: "alibaba/happy-wan/text-to-video", imageToVideo: "alibaba/happy-wan/image-to-video", imageField: "start_image_url", endImage: true, audio: "audio" });
    expect(m?.kie).toEqual({ family: "happywan", model: "happywan/video" });
    expect(m?.apimart).toEqual({ family: "happywan", model: "happywan" });
    expect(m?.revana).toEqual({ model: "wan-4-preview" });
    expect(m?.offOpenRouter ?? m?.replicate ?? m?.bytedance).toBeUndefined();
  });

  it("HappyWan Prime is HappyWan's faster tier: the same options and fal fields, its own routes everywhere, Replicate too, and is not verified", () => {
    const m = findVideoModel("alibaba/happywan-prime");
    const base = findVideoModel("alibaba/happywan");
    expect(m).toMatchObject({ name: "HappyWan Prime", provider: "alibaba", verified: false, featured: false, badges: ["new"] });
    for (const k of ["caps", "durations", "defaultDuration", "resolutions", "defaultResolution", "aspectRatios"] as const) expect(m?.[k], k).toEqual(base?.[k]);
    expect(m?.estCostPerSecUsd).toEqual({ "480p": 0.068, "720p": 0.14, "1080p": 0.28 });
    expect(m?.fal).toEqual({ ...base?.fal, textToVideo: "alibaba/happy-wan/prime/text-to-video", imageToVideo: "alibaba/happy-wan/prime/image-to-video" });
    expect(m?.kie).toEqual({ family: "happywan", model: "happywan/video-prime" });
    expect(m?.apimart).toEqual({ family: "happywan", model: "happywan-prime" });
    expect(m?.revana).toEqual({ model: "happywan-prime" });
    expect(m?.replicate).toEqual({ model: "alibaba/happywan-prime" });
    expect(m?.offOpenRouter ?? m?.bytedance).toBeUndefined();
  });

  it("FLUX 3.1 Video is on OpenRouter and fal (its reference endpoint too), a first frame or style references, up to 4K, and is not verified", () => {
    const m = findVideoModel("black-forest-labs/flux-3-1-video");
    expect(m).toMatchObject({ name: "FLUX 3.1 Video", provider: "black-forest-labs", verified: false, featured: true, badges: ["new"], durations: { min: 5, max: 20 }, defaultResolution: "1080p" });
    expect(m?.caps).toEqual({ textToVideo: true, imageToVideo: true, lastFrame: false, audio: true, promptRequired: true });
    expect(m?.resolutions).toEqual(["720p", "1080p", "2K", "4K"]);
    expect(m?.aspectRatios).toEqual(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16", "9:21"]);
    expect(m?.estCostPerSecUsd).toEqual({ "720p": 0.12, "1080p": 0.22, "2K": 0.28, "4K": 0.41 });
    expect(m?.estCostPerSecReferenceUsd).toEqual({ "720p": 0.13, "1080p": 0.23, "2K": 0.3, "4K": 0.44 });
    expect(m?.fal).toEqual({
      textToVideo: "blackforestlabs/flux-3.1/text-to-video",
      imageToVideo: "blackforestlabs/flux-3.1/image-to-video",
      referenceToVideo: "blackforestlabs/flux-3.1/reference-to-video",
      duration: "number",
      aspect: "always",
      resolutions: { "720p": "720p", "1080p": "1080p", "2K": "1440p", "4K": "2160p" },
    });
    expect(m?.offOpenRouter ?? m?.kie ?? m?.apimart ?? m?.revana ?? m?.bytedance ?? m?.replicate).toBeUndefined();
  });

  it("Muse Video 2 is on OpenRouter and fal (its reference endpoint too), a first frame on fal only, 4-30 s at 720p, and is not verified", () => {
    const m = findVideoModel("meta/muse-video-2");
    expect(m).toMatchObject({ name: "Muse Video 2", provider: "meta", verified: false, featured: true, badges: ["new"], durations: { min: 4, max: 30, step: 1 }, defaultDuration: 5 });
    expect(m?.caps).toEqual({ textToVideo: true, imageToVideo: true, lastFrame: false, audio: true, promptRequired: true });
    expect(m).toMatchObject({ resolutions: ["720p"], defaultResolution: "720p", estCostPerSecUsd: { "720p": 0.08 } });
    expect(m?.aspectRatios).toEqual(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]);
    // OpenRouter lists no frames for it: a frame goes to fal.
    expect(m?.framesOffOpenRouter).toBe(true);
    expect(m?.fal).toEqual({
      textToVideo: "meta/muse-video-2/text-to-video",
      imageToVideo: "meta/muse-video-2/image-to-video",
      referenceToVideo: "meta/muse-video-2/reference-to-video",
      referenceFields: { images: "reference_image_urls" },
      duration: "number",
      aspect: "always",
      resolutions: { "720p": "720p" },
    });
    // Revana lists it too on 17 Dec 2026 (not routed); kie.ai, APIMart, Replicate and Wivy do not.
    expect(m?.offOpenRouter ?? m?.omitAspectRatioOnI2v ?? m?.kie ?? m?.apimart ?? m?.revana ?? m?.bytedance ?? m?.replicate ?? m?.wivy).toBeUndefined();
    expect(m?.estCostPerSecReferenceUsd ?? m?.estCostPerSecNoAudioUsd ?? m?.caps.mediaReferences).toBeUndefined();
    // No other model has its frames off OpenRouter.
    expect(VIDEO_MODELS.filter((v) => v.framesOffOpenRouter).map((v) => v.id)).toEqual(["meta/muse-video-2"]);
  });

  it("MAGI-2 is on APIMart and fal (kie.ai delisted it), with reference videos and audio on fal, a frame without a prompt, and is not verified", () => {
    const m = findVideoModel("sand-ai/magi-2");
    if (!m) throw new Error("catalog changed");
    expect(m.apimart).toEqual({ family: "magi2", model: "magi-2" });
    expect(m.fal).toEqual({
      textToVideo: "sand-ai/magi-2/text-to-video",
      imageToVideo: "sand-ai/magi-2/image-to-video",
      referenceToVideo: "sand-ai/magi-2/reference-to-video",
      referenceFields: { images: "reference_image_urls", videos: "reference_video_urls", audios: "reference_audio_urls" },
      endImage: true,
      duration: "number",
      aspect: "text",
      audio: "generate_audio",
    });
    expect(m.kie ?? m.revana ?? m.bytedance ?? m.replicate).toBeUndefined();
    expect(m).toMatchObject({ provider: "sand-ai", offOpenRouter: true, verified: false, resolutions: ["1080p"], estCostPerSecUsd: {}, omitAspectRatioOnI2v: true });
    // fal takes reference videos and audio (5 of each, 30 s of each in all) and a frame without a prompt; APIMart neither.
    expect(m.caps.mediaReferences).toEqual({ videos: 5, audios: 5, maxSec: 30 });
    expect(m.caps.promptRequired).toBeUndefined();
    expect(mediaReferenceProviders(m)).toEqual(["fal"]);
  });

  it("Kling 4.5 is Kling 4.0's successor on fal, kie.ai and APIMart, a preview: 480p (kie.ai, APIMart) and 1080p, 3–45 s, either frame or both, and is not verified", () => {
    const m = findVideoModel("fal/kling-v4.5");
    if (!m) throw new Error("catalog changed");
    expect(m).toMatchObject({ name: "Kling 4.5", provider: "kwaivgi", verified: false, featured: true, badges: ["new"], offOpenRouter: true, estCostPerSecUsd: {} });
    expect(m.description).toContain("preview");
    // No sound toggle: kie.ai's and APIMart's clips always have sound, fal has no sound field. None takes style references.
    expect(m.caps).toEqual({ textToVideo: true, imageToVideo: true, lastFrame: true, audio: false, references: false });
    // fal and kie.ai take a frame without a prompt; APIMart does not, so the catalog does not ask for one.
    expect(m.caps.promptRequired).toBeUndefined();
    expect(m.durations).toEqual({ min: 3, max: 45, step: 1 });
    expect(m.defaultDuration).toBe(5);
    // 480p is kie.ai's and APIMart's; on fal it is Draft Mode, not offered (fal's route maps 1080p alone and refuses the rest).
    expect(m.resolutions).toEqual(["480p", "1080p"]);
    expect(m.defaultResolution).toBe("1080p");
    expect(m.aspectRatios).toEqual(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]);
    expect(m.omitAspectRatioOnI2v).toBe(true);
    expect(m.fal).toEqual({
      textToVideo: "kling/v4.5-preview/text-to-video",
      imageToVideo: "kling/v4.5-preview/image-to-video",
      imageField: "start_image_url",
      endImage: true,
      duration: "number",
      aspect: "text",
      resolutions: { "1080p": "1080p" },
      refuseUnmapped: true,
    });
    expect(m.kie).toEqual({ family: "kling45", model: "kling-4.5-preview/text-to-video", imageModel: "kling-4.5-preview/image-to-video" });
    expect(m.apimart).toEqual({ family: "kling45", model: "kling-v4.5-preview" });
    // Revana and Replicate list it too by 16 Dec 2026 (not routed yet); Wivy does not.
    expect(m.revana ?? m.bytedance ?? m.replicate ?? m.wivy).toBeUndefined();
    // Kling 4.0 stays as it was, and the default video model is unchanged.
    expect(findVideoModel("fal/kling-v4")?.apimart).toEqual({ family: "kling4", model: "kling-v4" });
    expect(DEFAULT_VIDEO_MODEL).toBe("bytedance/seedance-2.5");
  });

  it("Seedance 2.6 is on OpenRouter, fal and APIMart (kie.ai delisted it): 4–30 s at 720p, 1080p or 4K, frames or references (videos and audio on fal), and is not verified", () => {
    const m = findVideoModel("bytedance/seedance-2.6");
    if (!m) throw new Error("catalog changed");
    expect(m).toMatchObject({ name: "Seedance 2.6", provider: "bytedance", verified: false, featured: true, badges: ["new"], durations: { min: 4, max: 30, step: 1 }, defaultDuration: 5 });
    expect(m.caps).toEqual({ textToVideo: true, imageToVideo: true, lastFrame: true, audio: true, realFaces: false, mediaReferences: { videos: 10, audios: 10, maxSec: 30 } });
    expect(m.caps.promptRequired).toBeUndefined(); // fal takes a frame without a prompt
    expect(m.resolutions).toEqual(["720p", "1080p", "4K"]);
    expect(m.defaultResolution).toBe("720p");
    expect(m.aspectRatios).toEqual(["21:9", "16:9", "4:3", "1:1", "3:4", "9:16"]);
    expect(m.omitAspectRatioOnI2v).toBe(true);
    // OpenRouter's token rates (11.7 / 12.8 / 5.2 per 1M) at 1280×720, 1920×1080 and 3840×2160, 24 fps.
    expect(m.estCostPerSecUsd).toEqual({ "720p": 0.2527, "1080p": 0.6221, "4K": 1.0109 });
    expect(m.fal).toEqual({
      textToVideo: "bytedance/seedance-2.6/text-to-video",
      imageToVideo: "bytedance/seedance-2.6/image-to-video",
      referenceToVideo: "bytedance/seedance-2.6/reference-to-video",
      referenceFields: { images: "image_urls", videos: "video_urls", audios: "audio_urls" },
      endImage: true,
      duration: "string",
      aspect: "always",
      resolutions: { "720p": "720p", "1080p": "1080p", "4K": "4k" },
      audio: "generate_audio",
    });
    expect(m.apimart).toEqual({ family: "seedance", model: "seedance-2-6" });
    expect(mediaReferenceProviders(m)).toEqual(["fal"]);
    // Revana and Replicate list it too on 22 Dec 2026 (not routed); Wivy does not. Seedance 2.6 Flash is not listed.
    // kie.ai delisted it on 25 Dec 2026.
    expect(m.kie ?? m.offOpenRouter ?? m.framesOffOpenRouter ?? m.revana ?? m.bytedance ?? m.replicate ?? m.wivy).toBeUndefined();
    expect(findVideoModel("bytedance/seedance-2.6-flash")).toBeUndefined();
    // Seedance 2.5 stays as it was, and the default video model is unchanged.
    expect(findVideoModel("bytedance/seedance-2.5")?.fal?.textToVideo).toBe("bytedance/seedance-2.5/us/text-to-video");
    expect(DEFAULT_VIDEO_MODEL).toBe("bytedance/seedance-2.5");
  });

  it("every model that takes reference videos or audio has a provider that takes them as files (kie.ai, or fal's reference fields)", () => {
    for (const m of VIDEO_MODELS.filter((v) => v.caps.mediaReferences)) expect(mediaReferenceProviders(m), m.id).not.toEqual([]);
    const takers = (id: string): string[] => {
      const m = findVideoModel(id);
      if (!m) throw new Error(`catalog has no ${id}`);
      return mediaReferenceProviders(m);
    };
    expect(takers("alibaba/happywan")).toEqual(["kie"]); // its fal route takes none
    expect(takers("black-forest-labs/flux-3-1-video")).toEqual([]); // style references only
    expect(takers("meta/muse-video-2")).toEqual([]); // style references only: fal's reference audio is not wired
    expect(takers("bytedance/seedance-2.6")).toEqual(["fal"]);
  });

  it("kie.ai delisted every Seedance model (25 Dec 2026): none has a kie route, 2.5 and the 2.0s lose the reference videos and audio only kie took, and keep their other providers", () => {
    const seedance = VIDEO_MODELS.filter((m) => m.id.startsWith("bytedance/seedance-"));
    expect(seedance.map((m) => m.id)).toEqual([
      "bytedance/seedance-2.6", "bytedance/seedance-2.5", "bytedance/seedance-2.0", "bytedance/seedance-2.0-fast", "bytedance/seedance-2.0-mini", "bytedance/seedance-1-5-pro",
    ]);
    for (const m of seedance) expect(m.kie, m.id).toBeUndefined();
    const providers = (id: string): string[] => {
      const m = findVideoModel(id);
      if (!m) throw new Error(`catalog has no ${id}`);
      return modelProviders(m);
    };
    expect(providers("bytedance/seedance-2.6")).toEqual(["openrouter", "fal", "apimart"]);
    expect(providers("bytedance/seedance-2.5")).toEqual(["openrouter", "fal", "apimart", "revana", "bytedance", "replicate", "wivy"]);
    for (const id of ["bytedance/seedance-2.0", "bytedance/seedance-2.0-fast", "bytedance/seedance-2.0-mini"]) {
      expect(providers(id), id).toEqual(["openrouter", "apimart", "revana", "bytedance", "replicate"]);
    }
    // No fal reference endpoint for 2.5 (its `/us` routes take frames only) and no fal route for the 2.0s: nobody takes
    // their reference videos or audio, so they are image-reference models again and leave the video Edit mode.
    for (const id of ["bytedance/seedance-2.5", "bytedance/seedance-2.0", "bytedance/seedance-2.0-fast", "bytedance/seedance-2.0-mini"]) {
      const m = findVideoModel(id);
      expect(m?.caps.mediaReferences, id).toBeUndefined();
      expect(m && mediaReferenceProviders(m), id).toEqual([]);
    }
    // Their `verified` flags are left as they were: dropping a route verifies nothing new.
    expect(seedance.map((m) => m.verified)).toEqual([false, true, true, false, false, false]);
  });
});
