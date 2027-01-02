/** Who runs a video, and what it costs on each provider (`quoteVideo`). */
import { describe, expect, it } from "vitest";
import { findVideoModel } from "@shared/models";
import type { VideoModel } from "@shared/types";
import { pinQuote, quoteVideo, shownQuote } from "../video-cost";

const video = (id: string): VideoModel => {
  const m = findVideoModel(id);
  if (!m) throw new Error(`catalog has no ${id}`);
  return m;
};
const NOW = new Date("2026-10-19T12:00:00Z");
const BOTH = { openrouter: true, fal: true };
const usd = (q: ReturnType<typeof quoteVideo>) => Object.fromEntries(q.quotes.map((x) => [x.provider, x.usd]));

describe("quoteVideo", () => {
  it("runs a video on the cheaper provider, whatever the preference", () => {
    const q = quoteVideo(video("bytedance/seedance-2.5"), { duration: 5, resolution: "720p", aspectRatio: "16:9", audio: true }, BOTH, NOW);
    expect(q).toMatchObject({ provider: "openrouter", reason: "cheaper" });
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "fal", "apimart", "revana", "bytedance", "replicate", "wivy"]);
    expect(usd(q).openrouter).toBeCloseTo(1.1555);
    expect(usd(q).fal).toBeCloseTo(2.365);
    const pricier = { ...video("bytedance/seedance-2.5"), estCostPerSecUsd: { "720p": 1 } };
    expect(quoteVideo(pricier, { duration: 5, resolution: "720p" }, BOTH, NOW)).toMatchObject({ provider: "fal", reason: "cheaper" });
  });

  it("at the same price, the first in the catalog's order runs it, with the sound on or off", () => {
    // MiniMax H3 at 2K: $0.13/s on OpenRouter and fal.
    const h3 = video("minimax/hailuo-3");
    for (const audio of [true, false]) {
      const q = quoteVideo(h3, { prompt: "a fox", duration: 5, audio }, BOTH, NOW);
      expect(q).toMatchObject({ provider: "openrouter", reason: "tie" });
      expect(usd(q)).toMatchObject({ openrouter: expect.closeTo(0.65), fal: expect.closeTo(0.65) });
    }
    // Kling 3.0 Pro without sound, off OpenRouter: $0.45 on kie.ai and $0.448 on APIMart are the same price, so kie.ai.
    const silent = quoteVideo(video("kwaivgi/kling-v3.0-pro"), { prompt: "a fox", duration: 5, audio: false }, { fal: true, kie: true, apimart: true }, NOW);
    expect(silent).toMatchObject({ provider: "kie", reason: "tie" });
    expect(usd(silent)).toEqual({ fal: expect.closeTo(0.56), kie: expect.closeTo(0.45), apimart: expect.closeTo(0.448), replicate: expect.closeTo(1.12) });
  });

  it("goes to the provider that takes the request and has a key", () => {
    const refs = quoteVideo(video("minimax/hailuo-3"), { duration: 5, references: true }, BOTH, NOW);
    expect(refs).toMatchObject({ provider: "openrouter", reason: "one-ready" });
    expect(refs.quotes[1]).toMatchObject({ provider: "fal", refusal: "Takes no style references" });
    const falOnlyKey = quoteVideo(video("bytedance/seedance-2.5"), { duration: 5, resolution: "720p" }, { openrouter: false, fal: true }, NOW);
    expect(falOnlyKey).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(falOnlyKey.quotes[0]).toMatchObject({ provider: "openrouter", noKey: true });
    // No key yet: nobody runs it, and the composer shows the cheapest price.
    const none = quoteVideo(video("bytedance/seedance-2.5"), { duration: 5, resolution: "720p" }, { openrouter: false, fal: false }, NOW);
    expect(none.reason).toBe("none");
    expect(none.provider).toBeUndefined();
    expect(shownQuote(none)?.provider).toBe("openrouter");
  });

  it("with a kie.ai key: the cheapest of three, and kie's refusals send the run elsewhere", () => {
    const ALL = { openrouter: true, fal: true, kie: true };
    // Veo 3.1 at 1080p, 8 s with sound: $3.20 on OpenRouter, $1.275 a clip on kie.
    const veo = quoteVideo(video("google/veo-3.1"), { prompt: "a fox", duration: 8, resolution: "1080p", audio: true }, ALL, NOW);
    expect(veo).toMatchObject({ provider: "kie", reason: "cheaper" });
    expect(usd(veo)).toEqual({ openrouter: expect.closeTo(3.2), kie: expect.closeTo(1.275), apimart: expect.closeTo(1), revana: expect.closeTo(3.2), replicate: expect.closeTo(3.2) }); // APIMart, Revana and Replicate have no key here
    // kie's Veo always has sound: with it off, OpenRouter runs it.
    const silent = quoteVideo(video("google/veo-3.1"), { prompt: "a fox", duration: 8, resolution: "1080p", audio: false }, ALL, NOW);
    expect(silent).toMatchObject({ provider: "openrouter", reason: "one-ready" });
    expect(silent.quotes[1]).toMatchObject({ provider: "kie", refusal: "Always adds sound" });
    // Seedance 2.5 stays cheapest on OpenRouter.
    expect(quoteVideo(video("bytedance/seedance-2.5"), { prompt: "a fox", duration: 5, resolution: "720p" }, ALL, NOW)).toMatchObject({ provider: "openrouter", reason: "cheaper" });
    // Kling 3.0 Pro without sound, off OpenRouter: $0.45 on kie against $0.56 on fal.
    expect(quoteVideo(video("kwaivgi/kling-v3.0-pro"), { prompt: "a fox", duration: 5, audio: false }, ALL, NOW)).toMatchObject({ provider: "kie", reason: "cheaper" });
  });

  it("Kling 4.0, off OpenRouter: the cheapest of fal, kie.ai and APIMart; style references skip fal", () => {
    const kling = video("fal/kling-v4");
    // 10 s at 1080p: $2.35 on fal and APIMart, $2.125 on kie.
    const q = quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "1080p", aspectRatio: "21:9" }, { fal: true, kie: true, apimart: true }, NOW);
    expect(q).toMatchObject({ provider: "kie", reason: "cheaper" });
    expect(usd(q)).toEqual({ fal: expect.closeTo(2.35), kie: expect.closeTo(2.125), apimart: expect.closeTo(2.35), revana: expect.closeTo(2.7), replicate: expect.closeTo(2.35) });
    const refs = quoteVideo(kling, { prompt: "a fox", duration: 5, resolution: "720p", references: true }, { fal: true, apimart: true }, NOW);
    expect(refs).toMatchObject({ provider: "apimart", reason: "one-ready" });
    expect(refs.quotes[0]).toMatchObject({ provider: "fal", refusal: "Takes no style references" });
  });

  it("Kling 4.5 without a kie.ai key: APIMart runs 1080p (the cheapest) and 480p, fal what APIMart does not take", () => {
    const kling = video("fal/kling-v4.5");
    const both = { openrouter: true, fal: true, apimart: true };
    const quote = (q: ReturnType<typeof quoteVideo>, provider: string) => q.quotes.find((x) => x.provider === provider);
    // 10 s at 1080p: $1.985296 on APIMart (Gold), $2.46 on fal; kie.ai's $2.21 has no key here.
    const q = quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "1080p", aspectRatio: "21:9" }, both, NOW);
    expect(q).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(q.quotes.map((x) => x.provider)).toEqual(["fal", "kie", "apimart"]);
    expect(usd(q)).toEqual({ fal: expect.closeTo(2.46), kie: expect.closeTo(2.21), apimart: expect.closeTo(1.985296) });
    expect(quote(q, "kie")).toMatchObject({ noKey: true });
    // 3 s, the shortest clip: $0.5956 against fal's $0.738.
    expect(quoteVideo(kling, { prompt: "a fox", duration: 3, resolution: "1080p" }, both, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // 480p is kie.ai's and APIMart's ($0.0529416 a second): fal's is Draft Mode, not offered, so fal refuses it.
    const low = quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "480p", aspectRatio: "9:16" }, both, NOW);
    expect(low).toMatchObject({ provider: "apimart", reason: "one-ready" });
    expect(usd(low).apimart).toBeCloseTo(0.529416);
    expect(low.quotes[0]).toMatchObject({ provider: "fal", refusal: "Takes no 480p" });
    expect(quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "480p" }, { fal: true }, NOW)).toMatchObject({ reason: "none" });
    // Without a fal key, APIMart runs 1080p too.
    expect(quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "1080p" }, { apimart: true }, NOW)).toMatchObject({ provider: "apimart", reason: "one-ready" });
    // What APIMart does not take: a last frame alone, and a frame without a prompt; fal runs those.
    const lastOnly = quoteVideo(kling, { prompt: "a fox", duration: 5, lastFrame: true }, both, NOW);
    expect(lastOnly).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(quote(lastOnly, "apimart")).toMatchObject({ refusal: "Kling 4.5 on APIMart needs a first frame with the last frame" });
    const noPrompt = quoteVideo(kling, { prompt: "", duration: 5, firstFrame: true, lastFrame: true }, both, NOW);
    expect(noPrompt).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(quote(noPrompt, "apimart")).toMatchObject({ refusal: "Needs a prompt" });
    expect(quoteVideo(kling, { prompt: "", duration: 5, lastFrame: true }, { openrouter: true }, NOW)).toMatchObject({
      quotes: [{ provider: "fal", noKey: true }, { provider: "kie", noKey: true }, { provider: "apimart", noKey: true }],
      reason: "none",
    });
  });

  it("Kling 4.5 with every key: APIMart is the cheapest at 480p and 1080p, then kie.ai, which takes a frame without a prompt; a last frame alone stays on fal", () => {
    const kling = video("fal/kling-v4.5");
    const all = { openrouter: true, fal: true, kie: true, apimart: true };
    const quote = (q: ReturnType<typeof quoteVideo>, provider: string) => q.quotes.find((x) => x.provider === provider);
    // 10 s at 1080p: $1.985296 on APIMart, $2.21 on kie.ai (44.2 credits a second), $2.46 on fal.
    const hd = quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "1080p", aspectRatio: "21:9" }, all, NOW);
    expect(hd).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(usd(hd)).toEqual({ fal: expect.closeTo(2.46), kie: expect.closeTo(2.21), apimart: expect.closeTo(1.985296) });
    // 3 s, the shortest clip: $0.5956 against kie.ai's $0.663, more than half a cent apart.
    expect(quoteVideo(kling, { prompt: "a fox", duration: 3, resolution: "1080p" }, all, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // Without an APIMart key, kie.ai is cheaper than fal.
    expect(quoteVideo(kling, { prompt: "a fox", duration: 3, resolution: "1080p" }, { fal: true, kie: true }, NOW)).toMatchObject({ provider: "kie", reason: "cheaper" });
    // 480p: $0.529416 on APIMart against $0.59 on kie.ai (11.8 credits a second) for 10 s, $0.1588 against $0.177 for 3 s; fal refuses it.
    const low = quoteVideo(kling, { prompt: "a fox", duration: 10, resolution: "480p", aspectRatio: "9:16" }, all, NOW);
    expect(low).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(usd(low).kie).toBeCloseTo(0.59);
    expect(usd(low).apimart).toBeCloseTo(0.529416);
    expect(quote(low, "fal")).toMatchObject({ refusal: "Takes no 480p" });
    expect(quoteVideo(kling, { prompt: "a fox", duration: 3, resolution: "480p" }, all, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // A frame without a prompt: kie.ai takes it (APIMart wants a prompt). At 480p no provider ran that before (fal refuses 480p).
    const noPrompt = quoteVideo(kling, { prompt: "", duration: 5, resolution: "480p", firstFrame: true, lastFrame: true }, all, NOW);
    expect(noPrompt).toMatchObject({ provider: "kie", reason: "one-ready" });
    expect(usd(noPrompt).kie).toBeCloseTo(0.295);
    expect(quote(noPrompt, "apimart")).toMatchObject({ refusal: "Needs a prompt" });
    expect(quoteVideo(kling, { prompt: "", duration: 5, resolution: "480p", firstFrame: true }, { fal: true, apimart: true }, NOW)).toMatchObject({ reason: "none" });
    // At 1080p kie.ai is the cheaper of the two that take it: $1.105 against fal's $1.23 for 5 s.
    expect(quoteVideo(kling, { prompt: "", duration: 5, firstFrame: true }, all, NOW)).toMatchObject({ provider: "kie", reason: "cheaper" });
    // A last frame alone: only fal takes it.
    const lastOnly = quoteVideo(kling, { prompt: "a fox", duration: 5, lastFrame: true }, all, NOW);
    expect(lastOnly).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(quote(lastOnly, "kie")).toMatchObject({ refusal: "Kling 4.5 on kie.ai needs a first frame with the last frame" });
    expect(quoteVideo(kling, { prompt: "", duration: 5, lastFrame: true }, { openrouter: true, kie: true }, NOW)).toMatchObject({ reason: "none" });
    // With a kie.ai key alone, it runs both resolutions.
    expect(quoteVideo(kling, { prompt: "a fox", duration: 45, resolution: "480p" }, { kie: true }, NOW)).toMatchObject({ provider: "kie", reason: "one-ready" });
    expect(quoteVideo(kling, { prompt: "a fox", duration: 45 }, { kie: true }, NOW)).toMatchObject({ provider: "kie", reason: "one-ready" });
  });

  it("PixVerse 6 Max, on fal, kie.ai and APIMart: APIMart is the cheapest and takes a frame without a prompt, fal the dearest", () => {
    const max = video("pixverse/pixverse-v6-max");
    const all = { fal: true, kie: true, apimart: true };
    // 10 s at 1080p with sound: $2.52 on fal, $1.12 on kie, $0.996 on APIMart.
    const q = quoteVideo(max, { prompt: "a fox", duration: 10, resolution: "1080p", audio: true }, all, NOW);
    expect(q).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(usd(q)).toEqual({ fal: expect.closeTo(2.52), kie: expect.closeTo(1.12), apimart: expect.closeTo(0.9956), revana: expect.closeTo(1.3), replicate: expect.closeTo(2.8) });
    const noPrompt = quoteVideo(max, { prompt: "", duration: 5, firstFrame: true }, { kie: true, apimart: true }, NOW);
    expect(noPrompt).toMatchObject({ provider: "apimart", reason: "one-ready" });
    expect(noPrompt.quotes[1]).toMatchObject({ provider: "kie", refusal: "Needs a prompt" });
    // With fal and kie.ai keys, kie; with fal's alone, fal.
    expect(quoteVideo(max, { prompt: "a fox", duration: 5 }, { fal: true, kie: true }, NOW)).toMatchObject({ provider: "kie", reason: "cheaper" });
    expect(quoteVideo(max, { prompt: "a fox", duration: 5 }, BOTH, NOW)).toMatchObject({ provider: "fal" });
  });

  it("PixVerse V7, on fal, kie.ai, APIMart and Replicate: APIMart is the cheapest; the other three tie within half a cent, except at 480p and 2K", () => {
    const v7 = video("pixverse/pixverse-v7");
    const all = { fal: true, kie: true, apimart: true, replicate: true };
    // 10 s at 1080p, sound included everywhere: $1.4208 on fal, $1.42 on kie, $1.136 on APIMart, $1.4223 on Replicate.
    const q = quoteVideo(v7, { prompt: "a fox", duration: 10, resolution: "1080p", audio: true }, all, NOW);
    expect(q).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(usd(q)).toEqual({ fal: expect.closeTo(1.4208), kie: expect.closeTo(1.42), apimart: expect.closeTo(1.136), replicate: expect.closeTo(1.4223) });
    const three = { fal: true, kie: true, replicate: true };
    // 5 s at 720p: $0.3552, $0.355, $0.3556, a tie, so fal (first in the catalog's order) runs it.
    expect(quoteVideo(v7, { prompt: "a fox", duration: 5, resolution: "720p", audio: false }, three, NOW)).toMatchObject({ provider: "fal", reason: "tie" });
    // 60 s at 1080p: kie.ai is $0.0048 under fal, still the same price.
    expect(quoteVideo(v7, { prompt: "a fox", duration: 60, resolution: "1080p" }, { fal: true, kie: true }, NOW)).toMatchObject({ provider: "fal", reason: "tie" });
    // 30 s at 2K: $7.992 on fal, $8.01 on kie, $8.0001 on Replicate; 60 s at 480p: $2.1312 on fal, $2.16 on kie.
    expect(quoteVideo(v7, { prompt: "a fox", duration: 30, resolution: "2K" }, three, NOW)).toMatchObject({ provider: "fal", reason: "cheaper" });
    expect(quoteVideo(v7, { prompt: "a fox", duration: 60, resolution: "480p" }, { kie: true, fal: true }, NOW)).toMatchObject({ provider: "fal", reason: "cheaper" });
    // A frame without a prompt: Replicate wants one, the others do not.
    const noPrompt = quoteVideo(v7, { prompt: "", duration: 5, firstFrame: true }, { kie: true, replicate: true }, NOW);
    expect(noPrompt).toMatchObject({ provider: "kie", reason: "one-ready" });
    expect(noPrompt.quotes.find((x) => x.provider === "replicate")).toMatchObject({ refusal: "Needs a prompt" });
    expect(quoteVideo(v7, { prompt: "", duration: 5, firstFrame: true }, all, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
  });

  it("Seedance 1.5 Pro, on APIMart only since OpenRouter retired it: APIMart runs it at its price, and no other key helps", () => {
    const s15 = video("bytedance/seedance-1-5-pro");
    // 5 s at 720p: $0.22 on APIMart.
    const q = quoteVideo(s15, { prompt: "a fox", duration: 5, resolution: "720p", aspectRatio: "16:9" }, { openrouter: true, fal: true, kie: true, apimart: true }, NOW);
    expect(q).toMatchObject({ provider: "apimart", reason: "only" });
    expect(q.quotes).toEqual([{ provider: "apimart", noKey: false, usd: expect.closeTo(0.22) }]);
    expect(quoteVideo(s15, { prompt: "a fox", duration: 5 }, { openrouter: true, fal: true, kie: true }, NOW)).toMatchObject({ quotes: [{ provider: "apimart", noKey: true }], reason: "none" });
  });

  it("MAGI-2, on fal and APIMart (kie.ai delisted it): APIMart is cheaper; reference videos and audio, and a frame without a prompt, go to fal", () => {
    const magi = video("sand-ai/magi-2");
    const all = { openrouter: true, fal: true, kie: true, apimart: true, revana: true, bytedance: true, replicate: true };
    // 10 s at 1080p: $0.80 on APIMart, $1.00 on fal, with or without sound, with frames or reference images.
    const q = quoteVideo(magi, { prompt: "a fox", duration: 10, resolution: "1080p", aspectRatio: "16:9" }, all, NOW);
    expect(q).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(q.quotes.map((x) => x.provider)).toEqual(["fal", "apimart"]);
    expect(usd(q)).toEqual({ fal: expect.closeTo(1), apimart: expect.closeTo(0.8) });
    expect(quoteVideo(magi, { prompt: "a fox", duration: 10, audio: false, references: true }, all, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(quoteVideo(magi, { prompt: "a fox", duration: 5, firstFrame: true, lastFrame: true }, all, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // Only fal takes reference videos and audio (the output alone is billed), and a frame without a prompt.
    const media = quoteVideo(magi, { prompt: "a fox", duration: 10, referenceVideos: true, referenceVideoSec: 12, referenceAudios: true }, all, NOW);
    expect(media).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(usd(media).fal).toBeCloseTo(1);
    expect(media.quotes.find((x) => x.provider === "apimart")?.refusal).toBe("Takes no uploaded video or audio");
    const noPrompt = quoteVideo(magi, { prompt: "", duration: 5, firstFrame: true }, all, NOW);
    expect(noPrompt).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(noPrompt.quotes.find((x) => x.provider === "apimart")?.refusal).toBe("Needs a prompt");
    // Without a fal key, nobody runs those.
    expect(quoteVideo(magi, { prompt: "", duration: 5, firstFrame: true }, { apimart: true }, NOW)).toMatchObject({ reason: "none" });
    // No other key runs it.
    expect(quoteVideo(magi, { prompt: "a fox", duration: 5 }, { openrouter: true, kie: true, revana: true, bytedance: true, replicate: true }, NOW)).toMatchObject({ reason: "none" });
  });

  it("Gemini Omni Flash 1.2, on fal, kie.ai and APIMart: kie is the cheapest, fal takes no style references, APIMart no length and no price yet", () => {
    const omni = video("google/gemini-omni-flash-1.2");
    const all = { fal: true, kie: true, apimart: true };
    const both = { fal: true, apimart: true };
    // 8 s at 1080p: $0.9832 on fal, $0.40 on kie (10 credits a second).
    const q = quoteVideo(omni, { prompt: "a fox", duration: 8, resolution: "1080p", aspectRatio: "9:16" }, all, NOW);
    expect(q).toMatchObject({ provider: "kie", reason: "cheaper" });
    expect(q.quotes).toEqual([
      { provider: "fal", noKey: false, usd: expect.closeTo(0.9832) },
      { provider: "kie", noKey: false, usd: expect.closeTo(0.4) },
      { provider: "apimart", noKey: false },
      { provider: "replicate", noKey: true, usd: expect.closeTo(1.24) },
    ]);
    expect(quoteVideo(omni, { prompt: "a fox", duration: 8, resolution: "1080p", aspectRatio: "9:16" }, both, NOW)).toMatchObject({ provider: "fal", reason: "cheaper" });
    // kie and APIMart take style references, fal does not.
    const refs = quoteVideo(omni, { prompt: "a fox", duration: 8, references: true }, both, NOW);
    expect(refs).toMatchObject({ provider: "apimart", reason: "one-ready" });
    expect(refs.quotes[0]).toMatchObject({ provider: "fal", refusal: "Takes no style references" });
    expect(quoteVideo(omni, { prompt: "a fox", duration: 8, references: true }, all, NOW)).toMatchObject({ provider: "kie", reason: "cheaper" });
    // APIMart takes no length, so it runs only at the default: any other goes to fal or kie.
    const long = quoteVideo(omni, { prompt: "a fox", duration: 12 }, both, NOW);
    expect(long).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(long.quotes[2]).toMatchObject({ provider: "apimart", refusal: "Takes clips of 8 s" });
    // Between two frames fal and kie stop at 10 s, and nobody else takes 12.
    expect(quoteVideo(omni, { prompt: "a fox", duration: 10, firstFrame: true, lastFrame: true }, all, NOW)).toMatchObject({ provider: "kie" });
    expect(quoteVideo(omni, { prompt: "a fox", duration: 12, firstFrame: true, lastFrame: true }, all, NOW)).toMatchObject({ reason: "none" });
    // APIMart alone runs it, with no price known yet.
    expect(quoteVideo(omni, { prompt: "a fox", duration: 8 }, { apimart: true }, NOW)).toMatchObject({ provider: "apimart", reason: "one-ready" });
    expect(quoteVideo(omni, { prompt: "", duration: 8 }, { apimart: true }, NOW).quotes[2]).toMatchObject({ refusal: "Needs a prompt" });
    // An OpenRouter key does not help.
    expect(quoteVideo(omni, { prompt: "a fox", duration: 8 }, { openrouter: true }, NOW)).toMatchObject({ reason: "none" });
  });

  it("prices motion control and editing by the input video, once its length is known", () => {
    const motion = quoteVideo(video("fal/kling-v3-pro-motion-control"), { duration: 5, videoSec: 7.5 }, BOTH, NOW);
    expect(motion).toMatchObject({ provider: "fal", reason: "only" });
    expect(usd(motion)).toEqual({ fal: expect.closeTo(1.26) });
    const flux = video("black-forest-labs/flux-video-edit");
    // Not priced until the video's length is known: the first in the catalog's order.
    expect(quoteVideo(flux, { duration: 5 }, BOTH, NOW)).toMatchObject({ provider: "openrouter", reason: "unpriced" });
    const known = quoteVideo(flux, { duration: 5, videoSec: 10 }, BOTH, NOW);
    expect(known).toMatchObject({ provider: "openrouter", reason: "tie" });
    expect(usd(known)).toEqual({ openrouter: expect.closeTo(0.3), fal: expect.closeTo(0.3) });
  });

  it("ByteDance, on BytePlus ModelArk: OpenRouter's price (a tie goes to OpenRouter), less than fal and at times Revana; APIMart stays cheaper", () => {
    const sd25 = video("bytedance/seedance-2.5");
    const req = { prompt: "a fox", duration: 5, resolution: "720p", aspectRatio: "16:9" } as const;
    // 5 s at 720p: $1.156 on ByteDance (108,000 tokens at $10.70 per million), $2.365 on fal.
    const q25 = quoteVideo(sd25, req, { fal: true, bytedance: true }, NOW);
    expect(q25).toMatchObject({ provider: "bytedance", reason: "cheaper" });
    expect(usd(q25)).toMatchObject({ openrouter: expect.closeTo(1.1555), fal: expect.closeTo(2.365), bytedance: expect.closeTo(1.1556) });
    expect(quoteVideo(sd25, req, { openrouter: true, bytedance: true }, NOW)).toMatchObject({ provider: "openrouter", reason: "tie" });
    // Style references: fal takes none, ByteDance up to 30.
    expect(quoteVideo(sd25, { ...req, references: true }, { fal: true, bytedance: true }, NOW)).toMatchObject({ provider: "bytedance", reason: "one-ready" });
    // Seedance 2.0 at 1080p: $1.87 on ByteDance, $2.00 on Revana; APIMart's $1.77 wins when it has a key.
    const sd20 = video("bytedance/seedance-2.0");
    const hd = { prompt: "a fox", duration: 5, resolution: "1080p", aspectRatio: "16:9" } as const;
    const q20 = quoteVideo(sd20, hd, { revana: true, bytedance: true }, NOW);
    expect(q20).toMatchObject({ provider: "bytedance", reason: "cheaper" });
    expect(usd(q20)).toMatchObject({ revana: expect.closeTo(2), bytedance: expect.closeTo(1.871) });
    expect(quoteVideo(sd20, hd, { apimart: true, bytedance: true }, NOW).provider).toBe("apimart");
    // Seedance 2.0 Fast costs more on ModelArk ($5.60 per million tokens) than on OpenRouter ($4.20).
    expect(quoteVideo(video("bytedance/seedance-2.0-fast"), { ...req }, { openrouter: true, bytedance: true }, NOW)).toMatchObject({ provider: "openrouter", reason: "cheaper" });
    // What ModelArk does not take goes elsewhere: 9:21.
    const tall = quoteVideo(sd20, { ...hd, aspectRatio: "9:21" }, { openrouter: true, bytedance: true }, NOW);
    expect(tall).toMatchObject({ provider: "openrouter", reason: "one-ready" });
    expect(tall.quotes.find((x) => x.provider === "bytedance")).toMatchObject({ refusal: "Takes no 9:21" });
    // A reference video ran on kie.ai alone (ModelArk takes videos by public link only); since kie.ai delisted Seedance, nobody runs one.
    const withVideo = quoteVideo(sd20, { ...hd, referenceVideos: true, referenceVideoSec: 4 }, { openrouter: true, apimart: true, revana: true, bytedance: true, replicate: true }, NOW);
    expect(withVideo.reason).toBe("none");
    expect(withVideo.quotes.find((x) => x.provider === "bytedance")).toMatchObject({ refusal: "Takes videos by public link only" });
  });

  it("Seedance 2.5 (prices read 14 Dec 2026): 1080p where OpenRouter's live list offers it; 4K is in the price tables but never offered", () => {
    const sd25 = video("bytedance/seedance-2.5");
    expect(sd25.resolutions).not.toContain("4K");
    const req = { prompt: "a fox", duration: 5, aspectRatio: "16:9" } as const;
    // A 4K request (a stale setting) runs, and is priced, at the default 720p everywhere.
    const stale = quoteVideo(sd25, { ...req, resolution: "4K" }, { fal: true, apimart: true }, NOW);
    expect(usd(stale)).toMatchObject({ fal: expect.closeTo(2.365), apimart: expect.closeTo(1.08) });
    // OpenRouter's live list adds 1080p: $0.5346 a second on APIMart.
    const live: VideoModel = { ...sd25, resolutions: [...sd25.resolutions, "1080p"] };
    expect(usd(quoteVideo(live, { ...req, resolution: "1080p" }, { apimart: true }, NOW))).toMatchObject({ apimart: expect.closeTo(2.673) });
    // Were 4K offered: $0.86088 a second on APIMart.
    const uhd: VideoModel = { ...sd25, resolutions: [...sd25.resolutions, "1080p", "4K"] };
    expect(usd(quoteVideo(uhd, { ...req, resolution: "4K" }, { apimart: true }, NOW))).toMatchObject({ apimart: expect.closeTo(4.3044) });
  });

  it("Seedance 2.0 Mini at 480p, every key: APIMart runs the short clips kie.ai won on a tie before it delisted Seedance", () => {
    const m = video("bytedance/seedance-2.0-mini");
    const all = { openrouter: true, fal: true, kie: true, apimart: true, revana: true, bytedance: true, replicate: true, wivy: true };
    const req = { prompt: "a fox", resolution: "480p", aspectRatio: "16:9", audio: true } as const;
    // 5 s: $0.0907 on APIMart, $0.15 on Revana, $0.168 on OpenRouter; kie.ai's $0.095 tied APIMart and ran it.
    const q = quoteVideo(m, { ...req, duration: 5 }, all, NOW);
    expect(q).toMatchObject({ provider: "apimart", reason: "cheaper" });
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "apimart", "revana", "bytedance", "replicate"]);
    expect(usd(q)).toMatchObject({ openrouter: expect.closeTo(0.168), apimart: expect.closeTo(0.0907), revana: expect.closeTo(0.15) });
    expect(quoteVideo(m, { ...req, duration: 4 }, all, NOW).provider).toBe("apimart");
  });

  it("HappyWan, on OpenRouter, fal, kie.ai, APIMart and Revana: Revana is the cheapest, fal during its launch offer; style references skip fal", () => {
    const m = video("alibaba/happywan");
    const all = { openrouter: true, fal: true, kie: true, apimart: true, revana: true };
    const req = { prompt: "p", duration: 5, resolution: "1080p" as const, aspectRatio: "16:9" as const, audio: true };
    const after = new Date("2026-12-14T00:00:00Z");
    const q = quoteVideo(m, req, all, after);
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "fal", "kie", "apimart", "revana"]);
    expect(usd(q).openrouter).toBeCloseTo(1);
    expect(usd(q).fal).toBeCloseTo(1);
    expect(usd(q).kie).toBeCloseTo(1);
    expect(usd(q).apimart).toBeCloseTo(0.857);
    expect(usd(q).revana).toBeCloseTo(0.73);
    expect(q).toMatchObject({ provider: "revana", reason: "cheaper" });
    expect(quoteVideo(m, req, { openrouter: true, fal: true, kie: true, apimart: true }, after)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // fal's launch offer (half price) runs through 13 Dec 2026.
    const promo = quoteVideo(m, req, all, new Date("2026-12-13T12:00:00Z"));
    expect(promo).toMatchObject({ provider: "fal", reason: "cheaper" });
    expect(usd(promo).fal).toBeCloseTo(0.5);
    const refs = quoteVideo(m, { ...req, references: true }, all, new Date("2026-12-13T12:00:00Z"));
    expect(refs.quotes.find((x) => x.provider === "fal")?.refusal).toBe("Takes no style references");
    expect(refs).toMatchObject({ provider: "revana", reason: "cheaper" });
    // Reference videos: kie.ai only, billed on the clip and the reference videos.
    const media = quoteVideo(m, { ...req, referenceVideos: true, referenceVideoSec: 10 }, all, after);
    expect(media).toMatchObject({ provider: "kie", reason: "one-ready" });
    expect(usd(media).kie).toBeCloseTo(40 * 15 * 0.005);
  });

  it("HappyWan Prime, on six providers: APIMart is the cheapest, fal during its launch offer, Revana the dearest; reference videos go to kie.ai", () => {
    const m = video("alibaba/happywan-prime");
    const all = { openrouter: true, fal: true, kie: true, apimart: true, revana: true, replicate: true };
    const req = { prompt: "p", duration: 5, resolution: "1080p" as const, aspectRatio: "16:9" as const, audio: true };
    const after = new Date("2026-12-14T00:00:00Z");
    const q = quoteVideo(m, req, all, after);
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "fal", "kie", "apimart", "revana", "replicate"]);
    expect(usd(q).openrouter).toBeCloseTo(1.4);
    expect(usd(q).fal).toBeCloseTo(1.4);
    expect(usd(q).kie).toBeCloseTo(1.4);
    expect(usd(q).apimart).toBeCloseTo(1.2857);
    expect(usd(q).revana).toBeCloseTo(1.545);
    expect(usd(q).replicate).toBeCloseTo(1.4);
    expect(q).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // fal's launch offer (half price) runs through 13 Dec 2026.
    const promo = quoteVideo(m, req, all, new Date("2026-12-13T12:00:00Z"));
    expect(promo).toMatchObject({ provider: "fal", reason: "cheaper" });
    expect(usd(promo).fal).toBeCloseTo(0.7);
    const refs = quoteVideo(m, { ...req, references: true }, all, new Date("2026-12-13T12:00:00Z"));
    expect(refs.quotes.find((x) => x.provider === "fal")?.refusal).toBe("Takes no style references");
    expect(refs).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // Reference videos: kie.ai only, the clip at 56 credits a second and the reference videos at 33.6.
    const media = quoteVideo(m, { ...req, referenceVideos: true, referenceVideoSec: 10 }, all, after);
    expect(media).toMatchObject({ provider: "kie", reason: "one-ready" });
    expect(usd(media).kie).toBeCloseTo((56 * 5 + 33.6 * 10) * 0.005);
  });

  it("FLUX 3.1 Video, on OpenRouter and fal: the same list rates, so OpenRouter runs it; style references cost a little more on both", () => {
    const m = video("black-forest-labs/flux-3-1-video");
    const req = { prompt: "p", duration: 5, resolution: "1080p" as const, aspectRatio: "16:9" as const, audio: true };
    const q = quoteVideo(m, req, BOTH, NOW);
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "fal"]);
    expect(usd(q).openrouter).toBeCloseTo(1.1);
    expect(usd(q).fal).toBeCloseTo(1.1);
    expect(q).toMatchObject({ provider: "openrouter", reason: "tie" });
    const refs = quoteVideo(m, { ...req, resolution: "4K", references: true }, BOTH, NOW);
    expect(usd(refs).openrouter).toBeCloseTo(2.2);
    expect(usd(refs).fal).toBeCloseTo(2.2);
    expect(refs).toMatchObject({ provider: "openrouter", reason: "tie" });
    // fal takes them too, on its reference endpoint.
    expect(quoteVideo(m, { ...req, references: true }, { fal: true }, NOW)).toMatchObject({ provider: "fal", reason: "one-ready" });
    // BFL takes a first frame or references, not both: fal says so before anything is sent.
    const both = quoteVideo(m, { ...req, firstFrame: true, references: true }, BOTH, NOW);
    expect(both.quotes.find((x) => x.provider === "fal")?.refusal).toBe("Takes frames or style references, not both");
    // Reference videos and audio are not wired for it.
    expect(quoteVideo(m, { ...req, referenceVideos: true }, BOTH, NOW).reason).toBe("none");
  });

  it("Muse Video 2, on OpenRouter and fal at $0.08 a second: OpenRouter runs text and references, fal a first frame (OpenRouter takes none)", () => {
    const m = video("meta/muse-video-2");
    const req = { prompt: "p", duration: 10, resolution: "720p" as const, aspectRatio: "16:9" as const, audio: true };
    const q = quoteVideo(m, req, BOTH, NOW);
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "fal"]);
    expect(usd(q)).toEqual({ openrouter: expect.closeTo(0.8), fal: expect.closeTo(0.8) });
    expect(q).toMatchObject({ provider: "openrouter", reason: "tie" });
    const refs = quoteVideo(m, { ...req, references: true }, BOTH, NOW);
    expect(usd(refs)).toEqual({ openrouter: expect.closeTo(0.8), fal: expect.closeTo(0.8) });
    expect(refs).toMatchObject({ provider: "openrouter", reason: "tie" });
    // A first frame: OpenRouter refuses it, so fal runs it.
    const framed = quoteVideo(m, { ...req, firstFrame: true }, BOTH, NOW);
    expect(framed.quotes.find((x) => x.provider === "openrouter")).toMatchObject({ refusal: "Takes no frames" });
    expect(framed).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(usd(framed).fal).toBeCloseTo(0.8);
    // With an OpenRouter key alone, nobody takes it; with fal's alone, fal does.
    expect(quoteVideo(m, { ...req, firstFrame: true }, { openrouter: true }, NOW).reason).toBe("none");
    expect(quoteVideo(m, { ...req, firstFrame: true }, { fal: true }, NOW)).toMatchObject({ provider: "fal", reason: "one-ready" });
    // A last frame: neither takes one (the composer offers no slot for it).
    expect(quoteVideo(m, { ...req, firstFrame: true, lastFrame: true }, BOTH, NOW).reason).toBe("none");
    // Reference audio is not wired for it.
    expect(quoteVideo(m, { ...req, referenceAudios: true }, BOTH, NOW).reason).toBe("none");
  });

  it("Seedance 2.6, on OpenRouter, fal and APIMart: OpenRouter and APIMart tie (OpenRouter runs it), fal is the dearest; reference videos and audio go to fal", () => {
    const m = video("bytedance/seedance-2.6");
    const all = { openrouter: true, fal: true, kie: true, apimart: true };
    const req = { prompt: "a fox", duration: 5, resolution: "720p" as const, aspectRatio: "16:9" as const, audio: true };
    // 5 s at 720p: $1.2635 on OpenRouter, $1.2636 on APIMart, $2.5272 on fal. A kie.ai key changes nothing (kie.ai delisted it).
    const q = quoteVideo(m, req, all, NOW);
    expect(q.quotes.map((x) => x.provider)).toEqual(["openrouter", "fal", "apimart"]);
    expect(usd(q)).toEqual({ openrouter: expect.closeTo(1.2635), fal: expect.closeTo(2.5272), apimart: expect.closeTo(1.2636) });
    expect(q).toMatchObject({ provider: "openrouter", reason: "tie" });
    // 10 s at 4K: $10.109 on OpenRouter, $10.1088 on APIMart, $20.2176 on fal.
    expect(usd(quoteVideo(m, { ...req, duration: 10, resolution: "4K" }, all, NOW))).toEqual({
      openrouter: expect.closeTo(10.109), fal: expect.closeTo(20.2176), apimart: expect.closeTo(10.1088),
    });
    // Without an OpenRouter key, APIMart runs it.
    expect(quoteVideo(m, req, { fal: true, kie: true, apimart: true }, NOW)).toMatchObject({ provider: "apimart", reason: "cheaper" });
    // Reference videos (10 s of them): fal's $4.536 (its lower rate on 15 s); OpenRouter and APIMart take none.
    const withVideo = quoteVideo(m, { ...req, referenceVideos: true, referenceVideoSec: 10 }, all, NOW);
    expect(withVideo).toMatchObject({ provider: "fal", reason: "one-ready" });
    expect(usd(withVideo)).toMatchObject({ fal: expect.closeTo(4.536) });
    expect(withVideo.quotes.find((x) => x.provider === "openrouter")?.refusal).toBe("Takes no reference video or audio");
    expect(withVideo.quotes.find((x) => x.provider === "apimart")?.refusal).toBe("Takes no uploaded video or audio");
    // Reference audio alone: fal's $2.5272.
    expect(quoteVideo(m, { ...req, referenceAudios: true }, all, NOW)).toMatchObject({ provider: "fal", reason: "one-ready" });
    // Frames and references together: nobody takes them.
    expect(quoteVideo(m, { ...req, firstFrame: true, referenceAudios: true }, all, NOW).reason).toBe("none");
  });

  it("sends reference videos and audio to kie.ai only", () => {
    const wan = video("alibaba/wan-3.0");
    const all = { openrouter: true, kie: true, apimart: true };
    const q = quoteVideo(wan, { prompt: "p", duration: 5, resolution: "720p", referenceAudios: true }, all, NOW);
    expect(q.provider).toBe("kie");
    expect(q.quotes.find((x) => x.provider === "openrouter")?.refusal).toBe("Takes no reference video or audio");
    expect(q.quotes.find((x) => x.provider === "apimart")?.refusal).toBe("Takes no uploaded video or audio");
    expect(quoteVideo(wan, { prompt: "p", duration: 5, referenceVideos: true }, { openrouter: true, apimart: true }, NOW).reason).toBe("none");
  });
});

describe("pinQuote", () => {
  const ALL = { openrouter: true, fal: true, kie: true };
  const veo = (audio: boolean) => quoteVideo(video("google/veo-3.1"), { prompt: "a fox", duration: 8, resolution: "1080p", audio }, ALL, NOW);

  it("runs it on the provider picked by hand, though another costs less", () => {
    expect(veo(true).provider).toBe("kie");
    expect(pinQuote(veo(true), "openrouter")).toMatchObject({ provider: "openrouter", picked: true });
    expect(shownQuote(pinQuote(veo(true), "openrouter"))?.usd).toBeCloseTo(3.2);
  });

  it("keeps the automatic choice while the pick has no key, refuses the request or is unset", () => {
    expect(pinQuote(veo(true), "apimart")).toEqual(veo(true)); // no APIMart key
    expect(pinQuote(veo(false), "kie")).toEqual(veo(false)); // kie's Veo always adds sound
    expect(pinQuote(veo(true), undefined)).toEqual(veo(true));
  });
});
