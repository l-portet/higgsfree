import { describe, expect, it } from "vitest";
import { findImageModel, findVideoModel } from "@shared/models";
import { editorRows, exampleClip, GUIDE_EXAMPLES, GUIDE_MODELS, imageRows, motionRows, videoRows } from "../model-guides";
import type { LiveImageSpec, LiveVideoSpec } from "../openrouter";

const NOW = new Date("2026-12-03T12:00:00Z");

const VEO: LiveVideoSpec = {
  id: "google/veo-3.1",
  resolutions: ["720p", "1080p"],
  aspectRatios: ["16:9", "9:16"],
  durations: [4, 6, 8],
  frames: ["first_frame", "last_frame"],
  audio: true,
  pricing: { duration_seconds_with_audio: "0.40", duration_seconds_without_audio: "0.20" },
};
const FLUX_EDIT: LiveVideoSpec = { id: "black-forest-labs/flux-video-edit", resolutions: ["720p"], aspectRatios: [], durations: [5], frames: [], audio: false, pricing: { duration_seconds: "0.03" } };
const NANO_BANANA_PRO: LiveImageSpec = { id: "google/gemini-3-pro-image", outputModalities: ["image"], aspectRatios: ["1:1"], resolutions: ["1K", "2K", "4K"] };

describe("model guides", () => {
  it("names only models in the catalog", () => {
    for (const id of [...Object.values(GUIDE_MODELS), ...GUIDE_EXAMPLES.image, ...GUIDE_EXAMPLES.video]) expect(findImageModel(id) ?? findVideoModel(id), id).toBeDefined();
  });

  it("names no OpenRouter model when OpenRouter's catalog wasn't read", () => {
    expect(videoRows("openrouter", undefined, NOW)).toBeUndefined();
    expect(imageRows("openrouter", undefined)).toBeUndefined();
    for (const row of editorRows(undefined, 5, NOW)) expect(row.prices.map((p) => p.provider)).not.toContain("openrouter");
  });

  it("lists on OpenRouter only what its live catalogs list", () => {
    const video = videoRows("openrouter", [VEO], NOW)!;
    expect(video.map((r) => r.id)).toEqual(["google/veo-3.1"]);
    expect(video[0]).toMatchObject({ clip: { duration: 6, resolution: "720p", audio: true } });
    expect(video[0]!.usd).toBeCloseTo(2.4, 5); // 6 s × $0.40 with sound
    expect(imageRows("openrouter", [NANO_BANANA_PRO])!.map((r) => r.id)).toEqual(["google/gemini-3-pro-image"]);
  });

  it("lists Kling 3.0 on fal, priced", () => {
    const fal = videoRows("fal", undefined, NOW)!;
    for (const id of ["kwaivgi/kling-v3.0-std", "kwaivgi/kling-v3.0-pro"]) expect(typeof fal.find((r) => r.id === id)?.usd, id).toBe("number");
    expect(fal.some((r) => findVideoModel(r.id)?.caps.motionControl || findVideoModel(r.id)?.caps.videoEdit)).toBe(false);
  });

  it("prices every editor for the example clip, OpenRouter's from its live catalog", () => {
    const rows = editorRows([FLUX_EDIT], 5, NOW);
    expect(rows.length).toBeGreaterThanOrEqual(5);
    const flux = rows.find((r) => r.id === "black-forest-labs/flux-video-edit");
    expect(flux?.prices.find((p) => p.provider === "openrouter")?.usd).toBeCloseTo(0.15, 5); // 5 s × $0.03
    expect(rows.find((r) => r.id === "runway/aleph-2")).toBeUndefined(); // not in that catalog, and on no other provider
  });

  it("prices motion control by the reference video's length", () => {
    const rows = motionRows(10, NOW);
    expect(rows.map((r) => r.id).sort()).toEqual(["fal/kling-v3-pro-motion-control", "fal/kling-v3-standard-motion-control"]);
    for (const r of rows) expect(typeof r.usd).toBe("number");
  });

  it("picks a 5-second, 720p example clip where the model allows it", () => {
    expect(exampleClip(findVideoModel("kwaivgi/kling-v3.0-std")!)).toEqual({ duration: 5, resolution: "720p", audio: true });
    expect(exampleClip(findVideoModel("google/veo-3.1")!).duration).toBe(6);
  });
});
