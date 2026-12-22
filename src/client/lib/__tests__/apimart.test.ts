/** APIMart request builders and prices: each family's fields, what APIMart refuses, and what a run costs there. */
import { describe, expect, it } from "vitest";
import { APIMART_PRICES } from "@shared/apimart-prices";
import { findImageModel, findVideoModel, IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import type { ImageModel, VideoModel } from "@shared/types";
import { resultUrls } from "../apimart";
import { buildApimartImagePayload, buildApimartVideoPayload } from "../apimart-payloads";
import { apimartVideoPayloadFor, estimateApimartImageCost, estimateApimartVideoCost } from "../apimart-pricing";
import { quoteImage } from "../image-cost";

const video = (id: string): VideoModel => {
  const m = findVideoModel(id);
  if (!m) throw new Error(`catalog has no ${id}`);
  return m;
};
const image = (id: string): ImageModel => {
  const m = findImageModel(id);
  if (!m) throw new Error(`catalog has no ${id}`);
  return m;
};

describe("buildApimartVideoPayload", () => {
  it("Veo 3.1: 8 s clips, frames as `image_urls` with `generation_type: frame`; Lite takes none", () => {
    expect(buildApimartVideoPayload(video("google/veo-3.1-fast"), { prompt: "p", duration: 8, aspectRatio: "9:16", resolution: "4K" }, {})).toEqual({
      kind: "videos",
      body: { model: "veo3.1-fast", prompt: "p", duration: 8, resolution: "4k", aspect_ratio: "9:16" },
      priceKey: "veo3.1-fast",
      params: { duration: 8, resolution: "4K", aspectRatio: "9:16", audio: true },
    });
    expect(buildApimartVideoPayload(video("google/veo-3.1"), { prompt: "p", duration: 8 }, { firstFrame: "https://a", lastFrame: "https://b" }).body).toMatchObject({
      generation_type: "frame",
      image_urls: ["https://a", "https://b"],
    });
    expect(() => buildApimartVideoPayload(video("google/veo-3.1"), { prompt: "p", duration: 6 }, {})).toThrow("Takes clips of 8 s");
    expect(() => buildApimartVideoPayload(video("google/veo-3.1-lite"), { prompt: "p", duration: 8 }, { firstFrame: "https://a" })).toThrow("Takes no frames");
  });

  it("Seedance: `size`, and frames and references as roles", () => {
    const m = video("bytedance/seedance-2.0");
    expect(buildApimartVideoPayload(m, { prompt: "a fox", duration: 6, resolution: "1080p", audio: false }, { firstFrame: "https://a", lastFrame: "https://b" })).toEqual({
      kind: "videos",
      body: {
        model: "seedance-2.0",
        prompt: "a fox",
        size: "adaptive",
        resolution: "1080p",
        duration: 6,
        generate_audio: false,
        image_with_roles: [
          { url: "https://a", role: "first_frame" },
          { url: "https://b", role: "last_frame" },
        ],
      },
      priceKey: "seedance-2.0",
      params: { duration: 6, resolution: "1080p", audio: false },
    });
    expect(buildApimartVideoPayload(m, { prompt: "a fox", duration: 5 }, { references: ["https://r"] }).body).toMatchObject({ image_with_roles: [{ url: "https://r", role: "reference_image" }] });
  });

  it("Seedance 2.6: `seedance-2-6`, 720p to `4k`, the ratio as `size` without a frame, a prompt always (frames too), no 480p", () => {
    const m = video("bytedance/seedance-2.6");
    expect(buildApimartVideoPayload(m, { prompt: "a fox", duration: 30, aspectRatio: "21:9", resolution: "4K", audio: false }, {})).toEqual({
      kind: "videos",
      body: { model: "seedance-2-6", prompt: "a fox", size: "21:9", resolution: "4k", duration: 30, generate_audio: false },
      priceKey: "seedance-2-6",
      params: { duration: 30, resolution: "4K", aspectRatio: "21:9", audio: false },
    });
    expect(buildApimartVideoPayload(m, { prompt: "a fox", duration: 4, aspectRatio: "9:16" }, { firstFrame: "https://a", lastFrame: "https://b" }).body).toEqual({
      model: "seedance-2-6",
      prompt: "a fox",
      size: "adaptive",
      resolution: "720p",
      duration: 4,
      generate_audio: true,
      image_with_roles: [
        { url: "https://a", role: "first_frame" },
        { url: "https://b", role: "last_frame" },
      ],
    });
    expect(buildApimartVideoPayload(m, { prompt: "a fox", duration: 5 }, { references: ["https://r"] }).body).toMatchObject({ image_with_roles: [{ url: "https://r", role: "reference_image" }] });
    expect(() => buildApimartVideoPayload(m, { prompt: " ", duration: 5 }, { firstFrame: "https://a" })).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "a fox", duration: 5 }, { referenceVideos: ["https://v"] })).toThrow("Takes no uploaded video or audio");
    // Seedance 2.0 still takes a frame without a prompt.
    expect(buildApimartVideoPayload(video("bytedance/seedance-2.0"), { prompt: "", duration: 5 }, { firstFrame: "https://a" }).body).toMatchObject({ prompt: "" });
  });

  it("Kling 4.0: no `mode` and no sound field; frames as `image_urls`, references as roles", () => {
    const m = video("fal/kling-v4");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 12, aspectRatio: "21:9", resolution: "1080p" }, {})).toEqual({
      kind: "videos",
      body: { model: "kling-v4", prompt: "p", duration: 12, resolution: "1080p", aspect_ratio: "21:9" },
      priceKey: "kling-v4",
      params: { duration: 12, resolution: "1080p", aspectRatio: "21:9" },
    });
    expect(buildApimartVideoPayload(m, { prompt: "", duration: 5, aspectRatio: "9:16" }, { firstFrame: "https://a", lastFrame: "https://b" }).body).toEqual({
      model: "kling-v4",
      prompt: "",
      duration: 5,
      resolution: "720p",
      image_urls: ["https://a", "https://b"],
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { references: ["https://r"] }).body).toMatchObject({ image_with_roles: [{ url: "https://r", role: "reference_image" }] });
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 5 }, {})).toThrow("Needs a prompt");
  });

  it("Kling 4.5: `kling-v4.5-preview`, 3–45 s at 480p or 1080p, frames as `image_urls`, a prompt always, no sound field, no references", () => {
    const m = video("fal/kling-v4.5");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 60, aspectRatio: "4:3", resolution: "480p", audio: true }, {})).toEqual({
      kind: "videos",
      body: { model: "kling-v4.5-preview", prompt: "p", duration: 45, resolution: "480p", aspect_ratio: "4:3" },
      priceKey: "kling-v4.5-preview",
      params: { duration: 45, resolution: "480p", aspectRatio: "4:3" },
    });
    // With frames: no ratio (text-to-video only), 1080p by default.
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 2, aspectRatio: "9:16" }, { firstFrame: "https://a", lastFrame: "https://b" })).toEqual({
      kind: "videos",
      body: { model: "kling-v4.5-preview", prompt: "p", duration: 3, resolution: "1080p", image_urls: ["https://a", "https://b"] },
      priceKey: "kling-v4.5-preview",
      params: { duration: 3, resolution: "1080p" },
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a" }).body).toEqual({ model: "kling-v4.5-preview", prompt: "p", duration: 5, resolution: "1080p", image_urls: ["https://a"] });
    // fal takes these, APIMart does not: a frame without a prompt, a last frame alone.
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 5 }, { firstFrame: "https://a" })).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 5 }, {})).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { lastFrame: "https://b" })).toThrow("needs a first frame with the last frame");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { references: ["https://r"] })).toThrow("Takes no style references");
  });

  it("PixVerse 6 Max: `aspect_ratio` (PixVerse 6 sends `size`), a first frame only, no prompt needed with it", () => {
    const m = video("pixverse/pixverse-v6-max");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 15, aspectRatio: "2:3", resolution: "1080p", audio: true }, {})).toEqual({
      kind: "videos",
      body: { model: "pixverse-v6-max", prompt: "p", resolution: "1080p", duration: 15, audio: true, aspect_ratio: "2:3" },
      priceKey: "pixverse-v6-max",
      params: { duration: 15, resolution: "1080p", aspectRatio: "2:3", audio: true },
    });
    expect(buildApimartVideoPayload(m, { prompt: "", duration: 5, aspectRatio: "16:9" }, { firstFrame: "https://a" }).body).toEqual({
      model: "pixverse-v6-max",
      prompt: "",
      resolution: "720p",
      duration: 5,
      audio: false,
      image_urls: ["https://a"],
    });
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 5 }, {})).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a", lastFrame: "https://b" })).toThrow("Takes no last frame");
  });

  it("Gemini Omni Flash 1.2: no duration, frames in their own fields, references as `image_urls`, the ratio with a frame too", () => {
    const m = video("google/gemini-omni-flash-1.2");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 8, aspectRatio: "9:16", resolution: "4K" }, {})).toEqual({
      kind: "videos",
      body: { model: "gemini-omni-1.2-flash", prompt: "p", resolution: "4k", aspect_ratio: "9:16" },
      priceKey: "gemini-omni-1.2-flash",
      params: { duration: 8, resolution: "4K", aspectRatio: "9:16" },
    });
    // The model takes 3–15 s on fal; APIMart cannot be told a length.
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, {})).toThrow("Takes clips of 8 s");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 8, aspectRatio: "9:16" }, { firstFrame: "https://a", lastFrame: "https://b" })).toMatchObject({
      body: { model: "gemini-omni-1.2-flash", prompt: "p", resolution: "720p", aspect_ratio: "9:16", first_frame_image: "https://a", last_frame_image: "https://b" },
      params: { duration: 8, resolution: "720p", aspectRatio: "9:16" },
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 8 }, { references: ["https://r", "https://s"] }).body).toEqual({
      model: "gemini-omni-1.2-flash",
      prompt: "p",
      resolution: "720p",
      image_urls: ["https://r", "https://s"],
    });
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 8 }, { firstFrame: "https://a" })).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 8 }, { lastFrame: "https://b" })).toThrow("needs a first frame");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 8, aspectRatio: "1:1" }, {})).toThrow("Takes no 1:1");
  });

  it("Seedance 1.5 Pro: `aspect_ratio` and `audio`, both frames as `image_urls`, no references", () => {
    const m = video("bytedance/seedance-1-5-pro");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 12, aspectRatio: "21:9", resolution: "480p", audio: false }, {})).toEqual({
      kind: "videos",
      body: { model: "seedance-1-5-pro", prompt: "p", aspect_ratio: "21:9", resolution: "480p", duration: 12, audio: false },
      priceKey: "seedance-1-5-pro",
      params: { duration: 12, resolution: "480p", aspectRatio: "21:9", audio: false },
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a", lastFrame: "https://b" }).body).toMatchObject({
      resolution: "1080p",
      audio: true,
      image_urls: ["https://a", "https://b"],
    });
    // Every ratio it offers is one APIMart takes.
    for (const aspectRatio of m.aspectRatios) expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5, aspectRatio }, {})).not.toThrow();
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { references: ["https://r"] })).toThrow("Takes no style references");
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 5 }, {})).toThrow("Needs a prompt");
  });

  it("PixVerse V7: PixVerse 6 Max's shape, 3–60 s, 480p to 2K (`2k`), a first frame only, no prompt needed with it, no references", () => {
    const m = video("pixverse/pixverse-v7");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 60, aspectRatio: "3:2", resolution: "2K", audio: true }, {})).toEqual({
      kind: "videos",
      body: { model: "pixverse-v7", prompt: "p", resolution: "2k", duration: 60, audio: true, aspect_ratio: "3:2" },
      priceKey: "pixverse-v7",
      params: { duration: 60, resolution: "2K", aspectRatio: "3:2", audio: true },
    });
    expect(buildApimartVideoPayload(m, { prompt: "", duration: 5, aspectRatio: "16:9", resolution: "480p" }, { firstFrame: "https://a" }).body).toEqual({
      model: "pixverse-v7",
      prompt: "",
      resolution: "480p",
      duration: 5,
      audio: false,
      image_urls: ["https://a"],
    });
    expect(() => buildApimartVideoPayload(m, { prompt: "", duration: 5 }, {})).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a", lastFrame: "https://b" })).toThrow("Takes no last frame");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { references: ["https://r"] })).toThrow("Takes no style references");
  });

  it("MAGI-2: one model for every mode, 4–30 s at 1080p, frames in their own fields, references as roles, a prompt always", () => {
    const m = video("sand-ai/magi-2");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 30, aspectRatio: "21:9" }, {})).toEqual({
      kind: "videos",
      body: { model: "magi-2", prompt: "p", duration: 30, resolution: "1080p", generate_audio: true, aspect_ratio: "21:9" },
      priceKey: "magi-2",
      params: { duration: 30, resolution: "1080p", aspectRatio: "21:9", audio: true },
    });
    // Frames: no ratio (the clip follows the first frame, and 21:9 is refused there).
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 12, aspectRatio: "21:9", audio: false }, { firstFrame: "https://a", lastFrame: "https://b" })).toEqual({
      kind: "videos",
      body: { model: "magi-2", prompt: "p", duration: 12, resolution: "1080p", generate_audio: false, first_frame_image: "https://a", last_frame_image: "https://b" },
      priceKey: "magi-2",
      params: { duration: 12, resolution: "1080p", audio: false },
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a" }).body).not.toHaveProperty("last_frame_image");
    // References: `reference_image` roles and the reference task named, with the ratio (16:9 when none is picked).
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { references: ["https://r1", "https://r2"] }).body).toEqual({
      model: "magi-2",
      prompt: "p",
      duration: 5,
      resolution: "1080p",
      generate_audio: true,
      aspect_ratio: "16:9",
      image_with_roles: [{ url: "https://r1", role: "reference_image" }, { url: "https://r2", role: "reference_image" }],
      omni_reference_task_type: "reference",
    });
    for (const aspectRatio of m.aspectRatios) expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5, aspectRatio }, {})).not.toThrow();
    // A prompt in every mode (kie takes frames without one).
    expect(() => buildApimartVideoPayload(m, { prompt: " ", duration: 5 }, { firstFrame: "https://a" })).toThrow("Needs a prompt");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 3 }, {}).params.duration).toBe(4);
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a", references: ["https://r"] })).toThrow("Takes frames or style references, not both");
    // Reference videos and audio run on kie.ai: the app uploads only images to APIMart.
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { referenceVideos: ["https://v"] })).toThrow("Takes no uploaded video or audio");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { referenceAudios: ["https://s"] })).toThrow("Takes no uploaded video or audio");
  });

  it("HappyWan: one model for every mode, 2–45 s with 21:9, frames as `image_urls`, references with the task named twice", () => {
    const m = video("alibaba/happywan");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 45, aspectRatio: "21:9", resolution: "480p", audio: false }, {})).toEqual({
      kind: "videos",
      body: { model: "happywan", prompt: "p", resolution: "480P", aspect_ratio: "21:9", duration: 45, audio: false },
      priceKey: "happywan",
      params: { duration: 45, resolution: "480p", aspectRatio: "21:9", audio: false },
    });
    // Frames: first then last in `image_urls`, `adaptive`, the task left on `auto`, and the prompt may be left out.
    expect(buildApimartVideoPayload(m, { prompt: "", duration: 5, aspectRatio: "16:9" }, { firstFrame: "https://a", lastFrame: "https://b" }).body).toEqual({
      model: "happywan",
      prompt: "",
      resolution: "1080P",
      aspect_ratio: "adaptive",
      duration: 5,
      audio: true,
      image_urls: ["https://a", "https://b"],
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a" }).body).toMatchObject({ image_urls: ["https://a"] });
    // Reference images: `image_urls` with both `generation_type` and `omni_reference_task_type` set to `reference`, and the ratio.
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 10, aspectRatio: "9:16" }, { references: ["https://r1", "https://r2"] }).body).toEqual({
      model: "happywan",
      prompt: "p",
      resolution: "1080P",
      aspect_ratio: "9:16",
      duration: 10,
      audio: true,
      image_urls: ["https://r1", "https://r2"],
      generation_type: "reference",
      omni_reference_task_type: "reference",
    });
    for (const aspectRatio of m.aspectRatios) expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5, aspectRatio }, {})).not.toThrow();
    expect(() => buildApimartVideoPayload(m, { prompt: " ", duration: 5 }, {})).toThrow("Needs a prompt");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { lastFrame: "https://b" })).toThrow("needs a first frame");
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a", references: ["https://r"] })).toThrow("Takes frames or style references, not both");
    // Reference videos and audio run on kie.ai: the app uploads only images to APIMart.
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { referenceVideos: ["https://v"] })).toThrow("Takes no uploaded video or audio");
  });

  it("HappyWan Prime: HappyWan's fields, as `happywan-prime`", () => {
    const m = video("alibaba/happywan-prime");
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 45, aspectRatio: "21:9", resolution: "480p", audio: false }, {})).toEqual({
      kind: "videos",
      body: { model: "happywan-prime", prompt: "p", resolution: "480P", aspect_ratio: "21:9", duration: 45, audio: false },
      priceKey: "happywan-prime",
      params: { duration: 45, resolution: "480p", aspectRatio: "21:9", audio: false },
    });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { firstFrame: "https://a", lastFrame: "https://b" }).body).toMatchObject({ image_urls: ["https://a", "https://b"], aspect_ratio: "adaptive" });
    expect(buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { references: ["https://r"] }).body).toMatchObject({ image_urls: ["https://r"], generation_type: "reference", omni_reference_task_type: "reference" });
    expect(() => buildApimartVideoPayload(m, { prompt: "p", duration: 5 }, { referenceVideos: ["https://v"] })).toThrow("Takes no uploaded video or audio");
  });

  it("maps the other families' own field names", () => {
    expect(buildApimartVideoPayload(video("minimax/hailuo-3"), { prompt: "p", duration: 6 }, { firstFrame: "https://a" }).body).toEqual({
      model: "MiniMax-H3",
      prompt: "p",
      duration: 6,
      resolution: "2K",
      first_frame_image: "https://a",
    });
    expect(buildApimartVideoPayload(video("kwaivgi/kling-v3.0-pro"), { prompt: "p", duration: 7, aspectRatio: "1:1", audio: true }, {}).body).toEqual({
      model: "kling-v3",
      prompt: "p",
      mode: "pro",
      duration: 7,
      aspect_ratio: "1:1",
      audio: true,
    });
    expect(buildApimartVideoPayload(video("kwaivgi/kling-video-o1"), { prompt: "p", duration: 5 }, { firstFrame: "https://a" }).body).toMatchObject({
      mode: "std",
      image_with_roles: [{ url: "https://a", role: "first_frame" }],
    });
    expect(buildApimartVideoPayload(video("black-forest-labs/flux-3-video"), { prompt: "p", duration: 12, resolution: "1080p" }, {}).body).toMatchObject({ resolution: "fhd", aspect_ratio: "auto" });
    expect(buildApimartVideoPayload(video("fal/vidu-q4"), { prompt: "", duration: 5, resolution: "2K" }, { firstFrame: "https://a" }).body).toMatchObject({ first_frame_image: "https://a", resolution: "2K" });
  });

  it("refuses what the family cannot do", () => {
    expect(() => buildApimartVideoPayload(video("minimax/hailuo-2.3"), { prompt: "p", duration: 10, resolution: "1080p" }, {})).toThrow("Takes 6 s clips at 1080p");
    expect(() => buildApimartVideoPayload(video("fal/gemini-omni-flash-1.1"), { prompt: "p", duration: 8 }, { firstFrame: "https://a", lastFrame: "https://b" })).toThrow("Takes no last frame");
    expect(() => buildApimartVideoPayload(video("minimax/hailuo-3"), { prompt: "p", duration: 6, audio: false }, {})).toThrow("Always adds sound");
    expect(() => buildApimartVideoPayload(video("kwaivgi/kling-v3.0-pro"), { prompt: "", duration: 5 }, {})).toThrow("Needs a prompt");
  });
});

describe("buildApimartImagePayload", () => {
  it("sends the ratio as `size`, one image, and references as urls", () => {
    expect(buildApimartImagePayload(image("google/gemini-3-pro-image"), { prompt: "p", aspectRatio: "16:9", size: "4K" }, ["https://r"])).toEqual({
      kind: "images",
      body: { model: "gemini-3-pro-image-preview", prompt: "p", n: 1, image_urls: ["https://r"], size: "16:9", resolution: "4K" },
      priceKey: "gemini-3-pro-image-preview",
    });
    expect(buildApimartImagePayload(image("openai/gpt-image-2"), { prompt: "p", aspectRatio: "auto", size: "2K" }, []).body).toMatchObject({ resolution: "2k" });
    expect(buildApimartImagePayload(image("fal/z-image-turbo"), { prompt: "p", aspectRatio: "auto", size: "1K" }, []).body).toEqual({
      model: "z-image-turbo",
      prompt: "p",
      n: 1,
      size: "1:1",
      resolution: "1K",
      prompt_extend: false,
    });
  });

  it("GPT Image 2.6: GPT Image 2's fields under its own model", () => {
    expect(buildApimartImagePayload(image("openai/gpt-image-2.6"), { prompt: "p", aspectRatio: "4:5", size: "4K" }, ["https://r", "https://s"])).toEqual({
      kind: "images",
      body: { model: "gpt-image-2.6", prompt: "p", n: 1, image_urls: ["https://r", "https://s"], size: "4:5", resolution: "4k" },
      priceKey: "gpt-image-2.6",
    });
    expect(buildApimartImagePayload(image("openai/gpt-image-2.6"), { prompt: "p", aspectRatio: "auto", size: "1K" }, []).body).toEqual({
      model: "gpt-image-2.6",
      prompt: "p",
      n: 1,
      size: "auto",
      resolution: "1k",
    });
  });

  it.each(["flare", "sunburst"])("GPT Image 2.6 %s: GPT Image 2's fields under its own model, 21:9 included", (tier) => {
    expect(buildApimartImagePayload(image(`openai/gpt-image-2.6-${tier}`), { prompt: "p", aspectRatio: "21:9", size: "1K" }, ["https://r"])).toEqual({
      kind: "images",
      body: { model: `gpt-image-2.6-${tier}`, prompt: "p", n: 1, image_urls: ["https://r"], size: "21:9", resolution: "1k" },
      priceKey: `gpt-image-2.6-${tier}`,
    });
  });

  it("Seedream 5.5: `seedream-5-5`, the ratio as `size` with an uppercase `resolution`, the tier alone for `auto`, and APIMart's limits", () => {
    const m = image("bytedance-seed/seedream-5-5");
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "21:9", size: "2K" }, ["https://r", "https://s"])).toEqual({
      kind: "images",
      body: { model: "seedream-5-5", prompt: "p", n: 1, image_urls: ["https://r", "https://s"], size: "21:9", resolution: "2K" },
      priceKey: "seedream-5-5",
    });
    // APIMart reads `size: "auto"` as 2K whatever the `resolution`: a tier as `size` keeps 1K, the model picking the ratio.
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "auto", size: "1K" }, []).body).toEqual({
      model: "seedream-5-5",
      prompt: "p",
      n: 1,
      size: "1K",
    });
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "auto", size: "2K" }, ["https://r"]).body).toEqual({
      model: "seedream-5-5",
      prompt: "p",
      n: 1,
      image_urls: ["https://r"],
      size: "2K",
    });
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "1:1", size: "1K" }, Array<string>(10).fill("https://r")).body.image_urls).toHaveLength(10);
    expect(() => buildApimartImagePayload(m, { prompt: "p", aspectRatio: "1:1", size: "1K" }, Array<string>(11).fill("https://r"))).toThrow("Takes up to 10 reference images");
    expect(() => buildApimartImagePayload(m, { prompt: "p", aspectRatio: "5:4", size: "1K" }, [])).toThrow("Takes no 5:4");
  });

  it("Nano Banana 3: Gemini's fields (the ratio as `size`, `auto` too, and `resolution`), 14 references, no price", () => {
    const m = image("google/gemini-nano-banana-3");
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "9:16", size: "2K" }, ["https://r", "https://s"])).toEqual({
      kind: "images",
      body: { model: "gemini-nano-banana-3", prompt: "p", n: 1, image_urls: ["https://r", "https://s"], size: "9:16", resolution: "2K" },
      priceKey: "gemini-nano-banana-3",
    });
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "auto", size: "4K" }, []).body).toEqual({ model: "gemini-nano-banana-3", prompt: "p", n: 1, size: "auto", resolution: "4K" });
    for (const aspectRatio of m.aspectRatios) for (const size of m.sizes) expect(() => buildApimartImagePayload(m, { prompt: "p", aspectRatio, size }, [])).not.toThrow();
    expect(() => buildApimartImagePayload(m, { prompt: "p", aspectRatio: "1:1", size: "1K" }, Array<string>(15).fill("https://r"))).toThrow("Takes up to 14 reference images");
    // Billed by token (a hold by size, then the real usage): no estimate.
    expect(estimateApimartImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 0)).toBeUndefined();
  });

  it("MiniMax H3 Image: the ratio as `size` (`auto` too), an uppercase `resolution` always sent, and 16 references", () => {
    const m = image("minimax/minimax-h3-image");
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "21:9", size: "4K" }, ["https://r", "https://s"])).toEqual({
      kind: "images",
      body: { model: "minimax-h3-image", prompt: "p", n: 1, image_urls: ["https://r", "https://s"], size: "21:9", resolution: "4K" },
      priceKey: "minimax-h3-image",
    });
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "auto", size: "1K" }, []).body).toEqual({
      model: "minimax-h3-image",
      prompt: "p",
      n: 1,
      size: "auto",
      resolution: "1K",
    });
    for (const aspectRatio of m.aspectRatios) for (const size of m.sizes) expect(() => buildApimartImagePayload(m, { prompt: "p", aspectRatio, size }, [])).not.toThrow();
    expect(buildApimartImagePayload(m, { prompt: "p", aspectRatio: "1:1", size: "2K" }, Array<string>(16).fill("https://r")).body.image_urls).toHaveLength(16);
    expect(() => buildApimartImagePayload(m, { prompt: "p", aspectRatio: "1:1", size: "2K" }, Array<string>(17).fill("https://r"))).toThrow("Takes up to 16 reference images");
  });
});

describe("resultUrls", () => {
  it("reads every url of every item, given as a list or a string", () => {
    expect(resultUrls({ videos: [{ url: ["https://a.mp4"], expires_at: 1 }] })).toEqual(["https://a.mp4"]);
    expect(resultUrls({ images: [{ url: ["https://b.png", "https://c.png"] }, { url: "https://d.png" }] })).toEqual(["https://b.png", "https://c.png", "https://d.png"]);
    expect(resultUrls(undefined)).toEqual([]);
  });
});

describe("APIMart prices", () => {
  it("price every route at its defaults, and nothing else", () => {
    // APIMart lists no price for these yet (read 30 Oct 2026), or bills them in tokens only (GPT Image 2.6 Flare and
    // Sunburst, read 5 Nov 2026; MiniMax H3 Image, 13 Nov 2026; Nano Banana 3, 9 Dec 2026, whose per-size figures are only
    // the hold taken while it runs): no estimate rather than a guessed one.
    const unpriced = new Set(["gemini-omni-1.2-flash", "gpt-image-2.6", "gpt-image-2.6-flare", "gpt-image-2.6-sunburst", "minimax-h3-image", "gemini-nano-banana-3"]);
    const used = new Set<string>();
    for (const m of VIDEO_MODELS.filter((v) => v.apimart && !v.hidden)) {
      const durations: Partial<Record<string, number>> = { veo: 8, "gemini-omni": 8 };
      const req = { prompt: "a prompt", duration: durations[m.apimart?.family ?? ""] ?? m.defaultDuration, firstFrame: !m.caps.textToVideo };
      const { priceKey } = apimartVideoPayloadFor(m, req);
      used.add(priceKey);
      if (unpriced.has(priceKey)) expect(estimateApimartVideoCost(m, req), `${m.id} on APIMart`).toBeUndefined();
      else expect(estimateApimartVideoCost(m, req), `${m.id} on APIMart`).toBeGreaterThan(0);
    }
    for (const m of IMAGE_MODELS.filter((i) => i.apimart)) {
      const { priceKey } = buildApimartImagePayload(m, { prompt: "p", aspectRatio: "1:1", size: "1K" }, []);
      used.add(priceKey);
      if (unpriced.has(priceKey)) expect(estimateApimartImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 0), `${m.id} on APIMart`).toBeUndefined();
      else expect(estimateApimartImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 0), `${m.id} on APIMart`).toBeGreaterThan(0);
    }
    expect(Object.keys(APIMART_PRICES).filter((k) => !used.has(k))).toEqual([]);
  });

  it("price by the second, the clip or the image, with or without sound", () => {
    expect(estimateApimartVideoCost(video("kwaivgi/kling-v3.0-pro"), { prompt: "p", duration: 5, audio: true })).toBeCloseTo(0.672);
    expect(estimateApimartVideoCost(video("kwaivgi/kling-v3.0-pro"), { prompt: "p", duration: 5, audio: false })).toBeCloseTo(0.448);
    expect(estimateApimartVideoCost(video("google/veo-3.1"), { prompt: "p", duration: 8, resolution: "1080p" })).toBeCloseTo(1);
    expect(estimateApimartVideoCost(video("fal/gemini-omni-flash-1.1"), { prompt: "p", duration: 10, resolution: "4K" })).toBeCloseTo(0.9);
    expect(estimateApimartVideoCost(video("fal/kling-v4"), { prompt: "p", duration: 10, resolution: "1080p" })).toBeCloseTo(2.35);
    // Kling 4.5 Preview: $0.0529416 a second at 480p, $0.1985296 at 1080p (Gold, sound included), with or without frames.
    expect(estimateApimartVideoCost(video("fal/kling-v4.5"), { prompt: "p", duration: 10, resolution: "480p" })).toBeCloseTo(0.529416);
    expect(estimateApimartVideoCost(video("fal/kling-v4.5"), { prompt: "p", duration: 45, resolution: "1080p", firstFrame: true, lastFrame: true })).toBeCloseTo(8.933832);
    expect(estimateApimartVideoCost(video("fal/kling-v4.5"), { prompt: "p", duration: 5 })).toBeCloseTo(0.992648);
    expect(estimateApimartVideoCost(video("pixverse/pixverse-v6-max"), { prompt: "p", duration: 10, resolution: "1080p", audio: true })).toBeCloseTo(0.9956);
    expect(estimateApimartVideoCost(video("pixverse/pixverse-v6-max"), { prompt: "p", duration: 5, resolution: "720p", audio: false })).toBeCloseTo(0.1956);
    // PixVerse V7: $0.0568 a second at 720p (Gold), sound or not; $0.2136 at 2K.
    expect(estimateApimartVideoCost(video("pixverse/pixverse-v7"), { prompt: "p", duration: 5, resolution: "720p", audio: true })).toBeCloseTo(0.284);
    expect(estimateApimartVideoCost(video("pixverse/pixverse-v7"), { prompt: "p", duration: 5, resolution: "720p", audio: false })).toBeCloseTo(0.284);
    expect(estimateApimartVideoCost(video("pixverse/pixverse-v7"), { prompt: "p", duration: 10, resolution: "2K" })).toBeCloseTo(2.136);
    expect(estimateApimartVideoCost(video("bytedance/seedance-1-5-pro"), { prompt: "p", duration: 10, resolution: "1080p" })).toBeCloseTo(1.08);
    // Seedance 2.6: $0.25272 / $0.62208 / $1.01088 a second (Gold, the list price), with or without sound or frames.
    const sd26 = video("bytedance/seedance-2.6");
    expect(estimateApimartVideoCost(sd26, { prompt: "p", duration: 5 })).toBeCloseTo(1.2636);
    expect(estimateApimartVideoCost(sd26, { prompt: "p", duration: 10, resolution: "1080p", audio: false, firstFrame: true })).toBeCloseTo(6.2208);
    expect(estimateApimartVideoCost(sd26, { prompt: "p", duration: 30, resolution: "4K", references: true })).toBeCloseTo(30.3264);
    // MAGI-2: $0.08 a second at 1080p, with or without sound, with frames or reference images.
    const magi = video("sand-ai/magi-2");
    expect(estimateApimartVideoCost(magi, { prompt: "p", duration: 10 })).toBeCloseTo(0.8);
    expect(estimateApimartVideoCost(magi, { prompt: "p", duration: 30, audio: false })).toBeCloseTo(2.4);
    expect(estimateApimartVideoCost(magi, { prompt: "p", duration: 5, firstFrame: true, lastFrame: true })).toBeCloseTo(0.4);
    expect(estimateApimartVideoCost(magi, { prompt: "p", duration: 5, references: true })).toBeCloseTo(0.4);
    expect(estimateApimartVideoCost(magi, { prompt: "p", duration: 5, referenceVideos: true })).toBeUndefined();
    // HappyWan: Gold is 85.7% of the $0.05 / $0.10 / $0.20 list price, in every mode, with or without sound.
    const happywan = video("alibaba/happywan");
    expect(estimateApimartVideoCost(happywan, { prompt: "p", duration: 5 })).toBeCloseTo(0.85715);
    expect(estimateApimartVideoCost(happywan, { prompt: "p", duration: 45, resolution: "480p", audio: false })).toBeCloseTo(1.9287);
    expect(estimateApimartVideoCost(happywan, { prompt: "p", duration: 10, resolution: "720p", references: true })).toBeCloseTo(0.8571);
    expect(estimateApimartVideoCost(happywan, { prompt: "p", duration: 5, referenceAudios: true })).toBeUndefined();
    // HappyWan Prime: Gold $0.06429 / $0.12857 / $0.25714 a second.
    const prime = video("alibaba/happywan-prime");
    expect(estimateApimartVideoCost(prime, { prompt: "p", duration: 5 })).toBeCloseTo(1.2857);
    expect(estimateApimartVideoCost(prime, { prompt: "p", duration: 45, resolution: "480p", audio: false })).toBeCloseTo(2.89305);
    expect(estimateApimartVideoCost(prime, { prompt: "p", duration: 10, resolution: "720p", references: true })).toBeCloseTo(1.2857);
    expect(estimateApimartImageCost(image("google/gemini-3-pro-image"), { aspectRatio: "1:1", size: "2K" }, 4, 0)).toBeCloseTo(0.12);
    // A model with no reference fee costs the same with references.
    expect(estimateApimartImageCost(image("google/gemini-3-pro-image"), { aspectRatio: "1:1", size: "2K" }, 4, 3)).toBeCloseTo(0.12);
  });

  it("Seedream 5.5: $0.013 at 1K and $0.02275 at 2K (`auto` too), plus $0.0052 for each reference image", () => {
    const m = image("bytedance-seed/seedream-5-5");
    expect(estimateApimartImageCost(m, { aspectRatio: "1:1", size: "1K" }, 1, 0)).toBeCloseTo(0.013);
    expect(estimateApimartImageCost(m, { aspectRatio: "auto", size: "1K" }, 1, 0)).toBeCloseTo(0.013);
    expect(estimateApimartImageCost(m, { aspectRatio: "16:9", size: "2K" }, 1, 0)).toBeCloseTo(0.02275);
    // Every reference is billed, the first included, for each image made.
    expect(estimateApimartImageCost(m, { aspectRatio: "auto", size: "2K" }, 4, 2)).toBeCloseTo(4 * (0.02275 + 2 * 0.0052));
    expect(estimateApimartImageCost(m, { aspectRatio: "4:5", size: "1K" }, 1, 0)).toBeUndefined();
  });

  it("GPT Image 2.6, on APIMart only: it runs there with no price known yet", () => {
    const m = image("openai/gpt-image-2.6");
    const req = { aspectRatio: "9:16" as const, size: "2K" as const, count: 4, references: 8 };
    expect(quoteImage(m, req, { apimart: true })).toEqual({ quotes: [{ provider: "apimart", noKey: false }], provider: "apimart", reason: "only" });
    // No other key helps.
    expect(quoteImage(m, req, { openrouter: true, fal: true, kie: true })).toEqual({ quotes: [{ provider: "apimart", noKey: true }], reason: "none" });
  });

  it("Seedream 5.5, on OpenRouter, fal, kie.ai and APIMart: APIMart, the cheapest, runs it whenever its key is set", () => {
    const m = image("bytedance-seed/seedream-5-5");
    const req = { aspectRatio: "16:9" as const, size: "2K" as const, count: 4, references: 8 };
    expect(quoteImage(m, req, { apimart: true })).toMatchObject({
      quotes: [{ provider: "openrouter", noKey: true }, { provider: "fal", noKey: true }, { provider: "kie", noKey: true }, { provider: "apimart", noKey: false }],
      provider: "apimart",
      reason: "one-ready",
    });
    expect(quoteImage(m, req, { apimart: true }).quotes[3]?.usd).toBeCloseTo(4 * (0.02275 + 8 * 0.0052));
    expect(quoteImage(m, req, { openrouter: true, fal: true, kie: true, apimart: true })).toMatchObject({ provider: "apimart", reason: "cheaper" });
  });

  it.each(["flare", "sunburst"])("GPT Image 2.6 %s: priced on none of its providers, so OpenRouter runs it when its key is there", (tier) => {
    const m = image(`openai/gpt-image-2.6-${tier}`);
    const req = { aspectRatio: "21:9" as const, size: "1K" as const, count: 1, references: 8 };
    const all = { openrouter: true, fal: true, kie: true, apimart: true };
    expect(quoteImage(m, req, all)).toEqual({
      quotes: [{ provider: "openrouter", noKey: false }, { provider: "fal", noKey: false }, { provider: "kie", noKey: false }, { provider: "apimart", noKey: false }],
      provider: "openrouter",
      reason: "unpriced",
    });
    expect(quoteImage(m, req, { apimart: true })).toMatchObject({ provider: "apimart", reason: "one-ready" });
  });

  it("MiniMax H3 Image: billed in tokens on APIMart, OpenRouter and fal, so kie.ai runs it when its key is there, then OpenRouter", () => {
    const m = image("minimax/minimax-h3-image");
    const req = { aspectRatio: "16:9" as const, size: "2K" as const, count: 1, references: 2 };
    const all = quoteImage(m, req, { openrouter: true, fal: true, kie: true, apimart: true });
    expect(all).toMatchObject({ provider: "kie", reason: "cheaper" });
    expect(all.quotes.map((q) => [q.provider, q.usd])).toEqual([["openrouter", undefined], ["fal", undefined], ["kie", expect.closeTo((1.8 + 2 * 0.5) * 0.005)], ["apimart", undefined]]);
    expect(quoteImage(m, req, { openrouter: true, fal: true, apimart: true })).toMatchObject({ provider: "openrouter", reason: "unpriced" });
    expect(quoteImage(m, req, { apimart: true })).toMatchObject({ provider: "apimart", reason: "one-ready" });
  });
});
