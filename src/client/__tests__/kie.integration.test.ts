/**
 * kie.ai end to end against a mocked kie (and OpenRouter): inputs uploaded first, createTask, recordInfo
 * polled until the result is there, the file stored with the credits kie charged; who runs what once a
 * kie key is set; failures and the key test.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Generation } from "@shared/types";
import * as api from "@/lib/api";
import { getMediaBlob } from "@/lib/db/media";
import { cancelAllJobs } from "@/lib/engine";
import { limits, timing } from "@/lib/engine/constants";
import { subscribeEvents } from "@/lib/live";
import { resetLiveModels } from "@/lib/openrouter";
import { setProviderKey, setStoredFalKey, setStoredKey } from "@/lib/settings";
import { APIMART_KEY, FAL_KEY, installMockOpenRouter, KIE_KEY, MP4, PNG_2X2, PNG_DATA_URL, sleep, waitFor, type MockOpenRouter } from "./mock-openrouter";

let mock: MockOpenRouter;
const received: Generation[] = [];
let unsubscribe: () => void = () => undefined;

beforeEach(() => {
  mock = installMockOpenRouter();
  timing.pollIntervalMs = 5;
  limits.maxActiveJobs = 8;
  resetLiveModels();
  received.length = 0;
  unsubscribe = subscribeEvents((ev) => {
    if (ev.type === "generation") received.push(ev.generation);
  });
});

afterEach(async () => {
  unsubscribe();
  cancelAllJobs();
  await sleep(10);
});

const completed = (id: string) => (): boolean => received.some((g) => g.id === id && g.status === "completed");
const failed = (id: string) => (): boolean => received.some((g) => g.id === id && g.status === "failed");
const uploadImage = async (): Promise<string> => (await api.upload(new Blob([PNG_2X2], { type: "image/png" }))).media.id;
const video = async (req: Record<string, unknown>): Promise<Generation> => {
  const g = (await api.generateVideo({ prompt: "slow push in", model: "kwaivgi/kling-v3.0-pro", duration: 5, ...req })).generations[0];
  if (!g) throw new Error("no generation");
  return g;
};

describe("kie.ai videos", () => {
  it("uploads the frame, creates the task, polls it and stores the clip with what kie charged", async () => {
    setProviderKey("kie", KIE_KEY);
    const frame = await uploadImage();
    const g = await video({ duration: 6, firstFrame: frame, audio: false });
    expect(g).toMatchObject({ status: "running", provider: "kie", providerJobId: "task_1", inputs: { firstFrame: frame }, params: { duration: 6, audio: false } });

    expect(mock.kie("/api/file-base64-upload")[0]).toMatchObject({ host: "kieai.redpandaai.co", auth: `Bearer ${KIE_KEY}`, body: { base64Data: PNG_DATA_URL, uploadPath: "higgsfree" } });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "kling-3.0/video",
      input: { prompt: "slow push in", sound: false, duration: "6", mode: "pro", multi_shots: false, image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] },
    });

    await waitFor(completed(g.id));
    const done = await api.getGeneration(g.id);
    expect(done).toMatchObject({ status: "completed", costUsd: 0.315, output: { id: `${g.id}.mp4`, mime: "video/mp4", width: 720, height: 1280, durationSec: 5 } });
    expect(Array.from(new Uint8Array(await (await getMediaBlob(`${g.id}.mp4`))!.arrayBuffer()))).toEqual(Array.from(MP4));
    expect(mock.kie("/api/v1/jobs/recordInfo").every((s) => s.auth === `Bearer ${KIE_KEY}` && s.url === "/api/v1/jobs/recordInfo?taskId=task_1")).toBe(true);
    expect(mock.kie("/r/out.mp4")[0]?.auth).toBeUndefined(); // the CDN never sees the key
  });

  it("Kling 4.0 with a style reference: fal takes none, so kie runs it on reference-to-video", async () => {
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    const ref = await uploadImage();
    const g = await video({ model: "fal/kling-v4", resolution: "1080p", aspectRatio: "21:9", references: [ref] });
    expect(g).toMatchObject({ provider: "kie", inputs: { referenceImages: [ref] }, params: { duration: 5, resolution: "1080p", aspectRatio: "21:9" } });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "kling-4.0/reference-to-video",
      input: { prompt: "slow push in", duration: 5, resolution: "1080p", aspect_ratio: "21:9", image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] },
    });
    expect(mock.fal("/kling/v4/text-to-video")).toHaveLength(0);
    await waitFor(completed(g.id));
  });

  it("Kling 4.5, on fal, kie.ai and APIMart: kie runs 1080p and 480p, being the cheapest, frames without a prompt on image-to-video; a last frame alone goes to fal", async () => {
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    setProviderKey("apimart", APIMART_KEY);
    // 10 s at 1080p: $1.77 on kie, $1.97 on fal, $1.985 on APIMart.
    const hd = await video({ model: "fal/kling-v4.5", prompt: "a fox", duration: 10, resolution: "1080p", aspectRatio: "21:9" });
    expect(hd).toMatchObject({ provider: "kie", params: { duration: 10, resolution: "1080p", aspectRatio: "21:9" } });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "kling-4.5-preview/text-to-video",
      input: { prompt: "a fox", resolution: "1080p", duration: 10, aspect_ratio: "21:9" },
    });
    await waitFor(completed(hd.id));
    // 480p with both frames and no prompt: only kie takes it (fal's 480p is Draft Mode, APIMart wants a prompt).
    const first = await uploadImage();
    const last = await uploadImage();
    const low = await video({ model: "fal/kling-v4.5", prompt: "", duration: 30, resolution: "480p", aspectRatio: "9:16", firstFrame: first, lastFrame: last });
    expect(low).toMatchObject({ provider: "kie", params: { duration: 30, resolution: "480p" } });
    expect(mock.kie("/api/v1/jobs/createTask")[1]?.body).toEqual({
      model: "kling-4.5-preview/image-to-video",
      input: { resolution: "480p", duration: 30, first_frame_url: "https://tempfile.redpandaai.co/higgsfree/up-1.png", last_frame_url: "https://tempfile.redpandaai.co/higgsfree/up-2.png" },
    });
    await waitFor(completed(low.id));
    // A last frame alone: kie and APIMart need a first frame with it, so fal runs it.
    const end = await uploadImage();
    const lastOnly = await video({ model: "fal/kling-v4.5", prompt: "a fox", duration: 5, resolution: "1080p", lastFrame: end });
    expect(lastOnly.provider).toBe("fal");
    expect(mock.fal("/kling/v4.5-preview/image-to-video")[0]?.body).toMatchObject({ end_image_url: PNG_DATA_URL });
    await waitFor(completed(lastOnly.id));
    expect(mock.kie("/api/v1/jobs/createTask")).toHaveLength(2);
    expect(mock.apimart("/v1/videos/generations")).toHaveLength(0);
  });

  it("Gemini Omni Flash 1.2: kie is cheaper than fal, the length goes out as a number and the ratio with the frame", async () => {
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    const frame = await uploadImage();
    const g = await video({ model: "google/gemini-omni-flash-1.2", duration: 12, resolution: "1080p", aspectRatio: "9:16", firstFrame: frame });
    expect(g).toMatchObject({ provider: "kie", params: { duration: 12, resolution: "1080p", aspectRatio: "9:16" } });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "google/gemini-omni-flash-1-2",
      input: { prompt: "slow push in", duration: 12, resolution: "1080p", aspect_ratio: "9:16", first_frame_url: "https://tempfile.redpandaai.co/higgsfree/up-1.png" },
    });
    expect(mock.fal("/google/gemini-omni-flash/v1.2/image-to-video")).toHaveLength(0);
    await waitFor(completed(g.id));
    expect(await api.getGeneration(g.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });
  });

  it("PixVerse V7 with a kie key: a frame without a prompt goes to its image-to-video model, the sound off unless asked (kie's default is on)", async () => {
    setProviderKey("kie", KIE_KEY);
    const frame = await uploadImage();
    const g = await video({ model: "pixverse/pixverse-v7", prompt: "", duration: 45, resolution: "1080p", aspectRatio: "9:16", firstFrame: frame });
    expect(g).toMatchObject({ provider: "kie", params: { duration: 45, resolution: "1080p", audio: false } });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "pixverse-v7/image-to-video",
      input: { quality: "1080p", duration: 45, generate_audio_switch: false, image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] },
    });
    await waitFor(completed(g.id));
  });

  it("with every key: kie runs what it makes cheapest, the others what they do, and refusals go elsewhere", async () => {
    setStoredKey("test-key");
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    // Veo 3.1, 8 s at 1080p: $3.20 on OpenRouter, $1.275 a clip on kie.
    expect((await video({ model: "google/veo-3.1", duration: 8, resolution: "1080p", aspectRatio: "16:9" })).provider).toBe("kie");
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toMatchObject({ model: "veo-3-1", input: { model: "veo3", resolution: "1080p", duration: 8, generation_type: "TEXT_2_VIDEO" } });
    // kie's Veo always has sound: with it off, OpenRouter runs it.
    expect((await video({ model: "google/veo-3.1", duration: 8, resolution: "1080p", aspectRatio: "16:9", audio: false })).provider).toBe("openrouter");
    // Seedance 2.5 stays cheapest on OpenRouter.
    expect((await video({ model: "bytedance/seedance-2.5", resolution: "720p", aspectRatio: "16:9" })).provider).toBe("openrouter");
    expect(mock.calls("/api/v1/videos")).toHaveLength(2);
    expect(mock.kie("/api/v1/jobs/createTask")).toHaveLength(1);
  });

  it("video editing: the source video goes through the stream upload", async () => {
    setProviderKey("kie", KIE_KEY);
    const source = (await api.uploadVideo(new Blob([MP4], { type: "video/mp4" }))).media.id;
    const g = (await api.generateVideo({ prompt: "make it night", model: "fal/wan-2.7-edit", duration: 5, resolution: "720p", sourceVideo: source })).generations[0];
    if (!g) throw new Error("no generation");
    expect(g).toMatchObject({ provider: "kie", params: { duration: 0, resolution: "720p" } });
    expect(mock.kie("/api/file-stream-upload")[0]?.form).toEqual({ file: `${source} (${MP4.length} bytes)`, uploadPath: "higgsfree" });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "wan/2-7-videoedit",
      input: { prompt: "make it night", video_url: "https://tempfile.redpandaai.co/higgsfree/up-1.mp4", resolution: "720p" },
    });
    await waitFor(completed(g.id));
    expect(await api.getGeneration(g.id)).toMatchObject({ params: { duration: 5, resolution: "720p" } });
  });

  it("HappyWan with a reference video: only kie takes one, so kie runs it as the `reference` task, the video streamed up", async () => {
    setStoredKey("test-key");
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    const ref = await uploadImage();
    const clip = (await api.uploadVideo(new Blob([MP4], { type: "video/mp4" }))).media.id;
    const g = await video({ model: "alibaba/happywan", duration: 10, resolution: "720p", aspectRatio: "21:9", references: [ref], referenceVideos: [clip] });
    expect(g).toMatchObject({ provider: "kie", inputs: { referenceImages: [ref], referenceVideos: [clip] }, params: { duration: 10, resolution: "720p", aspectRatio: "21:9", audio: true } });
    expect(mock.kie("/api/file-stream-upload")[0]?.form).toEqual({ file: `${clip} (${MP4.length} bytes)`, uploadPath: "higgsfree" });
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "happywan/video",
      input: {
        prompt: "slow push in",
        resolution: "720P",
        duration: 10,
        aspect_ratio: "21:9",
        audio: true,
        reference_image_urls: [expect.stringMatching(/^https:\/\/tempfile\.redpandaai\.co\/higgsfree\/up-\d\.png$/)],
        reference_video_urls: [expect.stringMatching(/^https:\/\/tempfile\.redpandaai\.co\/higgsfree\/up-\d\.mp4$/)],
        reference_task_type: "reference",
      },
    });
    expect(mock.calls("/api/v1/videos")).toHaveLength(0);
    await waitFor(completed(g.id));
  });

  it("Seedance 2.6 with a reference video and every key, kie.ai's too: kie.ai delisted Seedance, so fal runs it; text alone goes to OpenRouter", async () => {
    setStoredKey("test-key");
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    setProviderKey("apimart", APIMART_KEY);
    const clip = (await api.uploadVideo(new Blob([MP4], { type: "video/mp4" }))).media.id;
    // 5 s at 1080p plus the 5 s video: $7.48 on fal; OpenRouter and APIMart take none, and kie.ai has no Seedance route.
    const g = await video({ model: "bytedance/seedance-2.6", prompt: "the dog from video 1 runs", resolution: "1080p", aspectRatio: "16:9", referenceVideos: [clip] });
    expect(g).toMatchObject({ provider: "fal", inputs: { referenceVideos: [clip] }, params: { duration: 5, resolution: "1080p", aspectRatio: "16:9" } });
    expect(mock.fal("/bytedance/seedance-2.6/reference-to-video")).toHaveLength(1);
    await waitFor(completed(g.id));
    // Text alone: OpenRouter and APIMart tie at $1.26 (the first in the catalog's order runs it).
    expect((await video({ model: "bytedance/seedance-2.6", resolution: "720p", aspectRatio: "16:9" })).provider).toBe("openrouter");
    expect(mock.kie("/api/v1/jobs/createTask")).toHaveLength(0);
    expect(mock.apimart("/v1/videos/generations")).toHaveLength(0);
  });

  it("a task kie fails ends with kie's message; a refused task is a 400 and nothing is left running", async () => {
    setProviderKey("kie", KIE_KEY);
    const g = await video({ prompt: "KIE_FAIL" });
    await waitFor(failed(g.id));
    expect((await api.getGeneration(g.id)).error).toBe("Content flagged by the provider");
    await expect(video({ prompt: "KIE_REJECT" })).rejects.toMatchObject({ status: 400, error: "prompt is not allowed" });
  });
});

describe("kie.ai images", () => {
  it("runs on kie when it is the cheapest: the reference is uploaded and the task polled until the image is there", async () => {
    setStoredKey("test-key");
    setProviderKey("kie", KIE_KEY);
    // Nano Banana Pro at 2K: $0.09 on kie, $0.134 on OpenRouter.
    const ref = await uploadImage();
    const g = (await api.generateImage({ prompt: "p", model: "google/gemini-3-pro-image", aspectRatio: "16:9", size: "2K", count: 1, referenceImages: [ref] })).generations[0];
    if (!g) throw new Error("no generation");
    expect(g.provider).toBe("kie");
    await waitFor(completed(g.id));
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: "nano-banana-pro",
      input: { prompt: "p", aspect_ratio: "16:9", resolution: "2K", output_format: "png", image_input: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] },
    });
    expect(await api.getGeneration(g.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315, output: { mime: "image/png", width: 2, height: 2 } });
    expect(mock.calls("/api/v1/chat/completions")).toHaveLength(0);
  });

  it.each(["flare", "sunburst"])("GPT Image 2.6 %s, billed in tokens: no estimate to route on, the edit model run with the reference, the cost recorded", async (tier) => {
    setProviderKey("kie", KIE_KEY);
    const ref = await uploadImage();
    const g = (await api.generateImage({ prompt: "p", model: `openai/gpt-image-2.6-${tier}`, aspectRatio: "21:9", size: "1K", count: 1, referenceImages: [ref] })).generations[0];
    if (!g) throw new Error("no generation");
    expect(g.provider).toBe("kie");
    await waitFor(completed(g.id));
    expect(mock.kie("/api/v1/jobs/createTask")[0]?.body).toEqual({
      model: `gpt-image-2-6/${tier}-image-to-image`,
      input: { prompt: "p", aspect_ratio: "21:9", resolution: "1K", input_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] },
    });
    expect(await api.getGeneration(g.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });
  });

  it("GPT Image 2.6 Economy, on kie.ai only: no `resolution`, the edit model run with a reference, the cost recorded", async () => {
    setProviderKey("kie", KIE_KEY);
    const req = { prompt: "p", model: "openai/gpt-image-2.6-economy", aspectRatio: "16:9" as const, size: "1K" as const, count: 1 };
    const plain = (await api.generateImage(req)).generations[0];
    if (!plain) throw new Error("no generation");
    expect(plain.provider).toBe("kie");
    await waitFor(completed(plain.id));
    const ref = await uploadImage();
    const edit = (await api.generateImage({ ...req, referenceImages: [ref] })).generations[0];
    if (!edit) throw new Error("no generation");
    await waitFor(completed(edit.id));
    expect(mock.kie("/api/v1/jobs/createTask").map((c) => c.body)).toEqual([
      { model: "gpt-image-2-6/economy-text-to-image", input: { prompt: "p", aspect_ratio: "16:9" } },
      { model: "gpt-image-2-6/economy-image-to-image", input: { prompt: "p", aspect_ratio: "16:9", input_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] } },
    ]);
    expect(await api.getGeneration(edit.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });
  });

  it("MiniMax H3 Image, on OpenRouter, fal and kie.ai: kie runs it, being the one priced, with `auto` kept and the edit model with a reference", async () => {
    setStoredKey("test-key");
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    const req = { prompt: "a red fox", model: "minimax/minimax-h3-image", aspectRatio: "auto" as const, size: "4K" as const, count: 1 };
    const plain = (await api.generateImage(req)).generations[0];
    if (!plain) throw new Error("no generation");
    expect(plain.provider).toBe("kie");
    await waitFor(completed(plain.id));
    const ref = await uploadImage();
    const edit = (await api.generateImage({ ...req, aspectRatio: "9:16", referenceImages: [ref] })).generations[0];
    if (!edit) throw new Error("no generation");
    expect(edit.provider).toBe("kie");
    await waitFor(completed(edit.id));
    expect(mock.kie("/api/v1/jobs/createTask").map((c) => c.body)).toEqual([
      { model: "minimax-h3/text-to-image", input: { prompt: "a red fox", aspect_ratio: "auto", resolution: "4K" } },
      { model: "minimax-h3/image-edit", input: { prompt: "a red fox", aspect_ratio: "9:16", resolution: "4K", image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] } },
    ]);
    expect(mock.calls("/api/v1/images")).toHaveLength(0);
    expect(mock.fal("/minimax/h3-image/text-to-image")).toHaveLength(0);
    expect(await api.getGeneration(edit.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });
  });

  it("Seedream 5.5, with kie.ai and fal keys: kie runs it, being the cheaper, with 1:1 for `auto` and the edit model with a reference", async () => {
    setProviderKey("kie", KIE_KEY);
    setStoredFalKey(FAL_KEY);
    const req = { prompt: "a red fox", model: "bytedance-seed/seedream-5-5", aspectRatio: "auto" as const, size: "2K" as const, count: 1 };
    const plain = (await api.generateImage(req)).generations[0];
    if (!plain) throw new Error("no generation");
    expect(plain.provider).toBe("kie");
    await waitFor(completed(plain.id));
    const ref = await uploadImage();
    const edit = (await api.generateImage({ ...req, referenceImages: [ref] })).generations[0];
    if (!edit) throw new Error("no generation");
    expect(edit.provider).toBe("kie");
    await waitFor(completed(edit.id));
    expect(mock.kie("/api/v1/jobs/createTask").map((c) => c.body)).toEqual([
      { model: "seedream/5-5-text-to-image", input: { prompt: "a red fox", aspect_ratio: "1:1", size: "2K" } },
      { model: "seedream/5-5-image-to-image", input: { prompt: "a red fox", aspect_ratio: "auto", size: "2K", image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] } },
    ]);
    expect(mock.fal("/bytedance/seedream/v5.5/text-to-image")).toHaveLength(0);
    expect(mock.fal("/bytedance/seedream/v5.5/edit")).toHaveLength(0);
    expect(await api.getGeneration(edit.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });
  });

  it("Kling Image 4.0, on fal and kie.ai: kie runs it, being the cheaper at 2K and the one priced at 4K, with the size in lower case", async () => {
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    const req = { prompt: "a red fox", model: "fal/kling-image-v4", aspectRatio: "auto" as const, size: "2K" as const, count: 1 };
    const plain = (await api.generateImage(req)).generations[0];
    if (!plain) throw new Error("no generation");
    expect(plain.provider).toBe("kie");
    await waitFor(completed(plain.id));
    const ref = await uploadImage();
    const edit = (await api.generateImage({ ...req, prompt: "@image_1 in the snow", aspectRatio: "16:9", size: "4K", referenceImages: [ref] })).generations[0];
    if (!edit) throw new Error("no generation");
    expect(edit.provider).toBe("kie");
    await waitFor(completed(edit.id));
    expect(mock.kie("/api/v1/jobs/createTask").map((c) => c.body)).toEqual([
      { model: "kling-4-0/image", input: { prompt: "a red fox", aspect_ratio: "auto", resolution: "2k" } },
      { model: "kling-4-0/image", input: { prompt: "@image_1 in the snow", aspect_ratio: "16:9", resolution: "4k", image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] } },
    ]);
    expect(mock.fal("/kling/v4/text-to-image")).toHaveLength(0);
    expect(mock.fal("/kling/v4/image-to-image")).toHaveLength(0);
    expect(await api.getGeneration(edit.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });
  });

  it("Qwen Image 3.5, on fal and kie.ai: with a kie key alone, 1:1 for `auto`, the size as `resolution`, the edit model with a reference; with both keys, fal (a tie, or the only taker)", async () => {
    setProviderKey("kie", KIE_KEY);
    const req = { prompt: "a red fox", model: "fal/qwen-image-3.5", aspectRatio: "auto" as const, size: "2K" as const, count: 1 };
    const plain = (await api.generateImage(req)).generations[0];
    if (!plain) throw new Error("no generation");
    expect(plain.provider).toBe("kie");
    await waitFor(completed(plain.id));
    const ref = await uploadImage();
    const edit = (await api.generateImage({ ...req, prompt: "image 1 in the snow", aspectRatio: "16:9", size: "1K", referenceImages: [ref] })).generations[0];
    if (!edit) throw new Error("no generation");
    expect(edit.provider).toBe("kie");
    await waitFor(completed(edit.id));
    expect(mock.kie("/api/v1/jobs/createTask").map((c) => c.body)).toEqual([
      { model: "qwen3-5/text-to-image", input: { prompt: "a red fox", resolution: "2K", image_size: "1:1" } },
      { model: "qwen3-5/image-to-image", input: { prompt: "image 1 in the snow", resolution: "1K", image_size: "16:9", image_urls: ["https://tempfile.redpandaai.co/higgsfree/up-1.png"] } },
    ]);
    expect(await api.getGeneration(edit.id)).toMatchObject({ status: "completed", provider: "kie", costUsd: 0.315 });

    // Both keys: the same price, so fal, listed first, runs it, with the ratio and size as an explicit `image_size`.
    setStoredFalKey(FAL_KEY);
    const tie = (await api.generateImage({ ...req, aspectRatio: "16:9", size: "1K" })).generations[0];
    if (!tie) throw new Error("no generation");
    expect(tie.provider).toBe("fal");
    await waitFor(completed(tie.id));
    expect(mock.fal("/alibaba/qwen-image-3.5/text-to-image")[0]?.body).toEqual({ prompt: "a red fox", image_size: { width: 1344, height: 768 } });
    // An `auto` edit, which kie cannot follow, goes to fal too, with no size.
    const viaFal = (await api.generateImage({ ...req, aspectRatio: "auto", referenceImages: [ref] })).generations[0];
    if (!viaFal) throw new Error("no generation");
    expect(viaFal.provider).toBe("fal");
    await waitFor(completed(viaFal.id));
    expect(mock.fal("/alibaba/qwen-image-3.5/edit")[0]?.body).toEqual({ prompt: "a red fox", image_urls: [PNG_DATA_URL] });
    expect(mock.kie("/api/v1/jobs/createTask")).toHaveLength(2);
  });

  it("goes to another provider when the one picked cannot take the request", async () => {
    setStoredFalKey(FAL_KEY);
    setProviderKey("kie", KIE_KEY);
    // kie's FLUX.1 Kontext has no 3:2; fal's does.
    const g = (await api.generateImage({ prompt: "p", model: "fal/flux-kontext-pro", aspectRatio: "3:2", size: "1K", count: 1, provider: "kie" })).generations[0];
    expect(g?.provider).toBe("fal");
  });
});

describe("kie.ai key", () => {
  it("is tested against the balance, which comes back in credits", async () => {
    expect(await api.testProviderKey("kie", KIE_KEY)).toEqual({ ok: true, credits: 1234.5 });
    await expect(api.testProviderKey("kie", "wrong")).rejects.toMatchObject({ status: 401, error: "Invalid kie.ai key" });
    await expect(api.testProviderKey("kie")).rejects.toMatchObject({ status: 400 });
  });
});
