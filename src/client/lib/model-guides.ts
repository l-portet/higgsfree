/**
 * The model lists and example prices on the guide pages (`/openrouter`, `/fal`, `/video-editing`,
 * `/motion-control`). Like `clip-prices.ts`, every price comes from `quoteVideo` / `quoteImage`, the functions the
 * composer prices a run with, and OpenRouter's side follows its live catalogs as the build read them. A page never
 * says a model runs on an OpenRouter key unless that catalog listed it.
 */
import { IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import type { ImageModel, ImageSize, ProviderId, VideoModel, VideoResolution } from "@shared/types";
import { ALL_KEYS, PROMPT, resolveModel } from "./clip-prices";
import { quoteImage } from "./image-cost";
import type { LiveImageSpec, LiveVideoSpec } from "./openrouter";
import { modelProviders } from "./providers";
import { quoteVideo, type VideoQuoteRequest } from "./video-cost";

/** The models the guide pages name in their copy, by id, so a rename in the catalog flows through. A test checks each exists. */
export const GUIDE_MODELS = {
  nanoBananaPro: "google/gemini-3-pro-image",
  veoFast: "google/veo-3.1-fast",
  klingStd: "kwaivgi/kling-v3.0-std",
  klingPro: "kwaivgi/kling-v3.0-pro",
} as const;

/** The models a guide names as examples when it sums up a list, best known first. A test checks each exists. */
export const GUIDE_EXAMPLES = {
  image: ["google/gemini-3-pro-image", "google/gemini-3.1-flash-image", "openai/gpt-5.4-image-2", "bytedance-seed/seedream-5-5", "krea/krea-2-large"],
  video: ["google/veo-3.1", "bytedance/seedance-2.5", "alibaba/wan-3.0", "x-ai/grok-imagine-video-1.5", "minimax/hailuo-3", "runway/gen-4.5"],
} as const;

/** The names of the `examples` that `rows` include, in the examples' order. */
export function exampleNames(rows: readonly { id: string; name: string }[], examples: readonly string[]): string[] {
  return examples.flatMap((id) => rows.find((r) => r.id === id)?.name ?? []);
}

/** USD for one run, or `"unpriced"` when the provider runs it but publishes no price the app can read. */
export type Price = number | "unpriced";

export interface ExampleClip {
  duration: number;
  resolution?: VideoResolution;
  audio: boolean;
}

export interface VideoRow {
  id: string;
  name: string;
  /** Every provider that runs the model (the page may name only some). */
  providers: ProviderId[];
  clip: ExampleClip;
  usd: Price;
}

export interface ImageRow {
  id: string;
  name: string;
  providers: ProviderId[];
  size: ImageSize;
  usd: Price;
}

export interface ProviderPrice {
  provider: ProviderId;
  usd: Price;
}

export interface EditorRow {
  id: string;
  name: string;
  editSource: VideoModel["editSource"];
  /** Each provider that runs it, with the price of editing the example source clip there. */
  prices: ProviderPrice[];
}

export interface MotionRow {
  id: string;
  name: string;
  /** The example reference video's length, which is also the clip's. */
  seconds: number;
  usd: Price;
}

/** The generators a guide lists: selectable, and not upscalers, editors or motion control (they have pages of their own). */
const generator = (m: VideoModel): boolean => !m.hidden && !m.caps.upscale && !m.caps.videoEdit && !m.caps.motionControl;

const byId = (live: LiveVideoSpec[] | undefined): Map<string, LiveVideoSpec> | undefined => (live ? new Map(live.map((s) => [s.id, s])) : undefined);

/** The providers a guide may name for a model: OpenRouter only when its live catalog was read (and listed it). */
function providersOf(m: VideoModel, live: LiveVideoSpec[] | undefined): ProviderId[] {
  const all = modelProviders(m);
  return live ? all : all.filter((p) => p !== "openrouter");
}

/** A clip to price a model on: 5 seconds where it can (else its next length up), 720p where it has it, sound when it makes it. */
export function exampleClip(m: VideoModel): ExampleClip {
  const d = m.durations;
  const duration = "options" in d ? (d.options.find((o) => o >= 5) ?? d.options.at(-1) ?? m.defaultDuration) : Math.min(Math.max(5, d.min), d.max);
  const resolution = m.resolutions.includes("720p") ? "720p" : (m.defaultResolution ?? m.resolutions[0]);
  return { duration, resolution, audio: m.caps.audio };
}

function videoPrice(m: VideoModel, provider: ProviderId, req: VideoQuoteRequest, now: Date): Price | undefined {
  const q = quoteVideo(m, req, ALL_KEYS, now).quotes.find((x) => x.provider === provider);
  if (!q || q.refusal) return undefined;
  return q.usd ?? "unpriced";
}

/**
 * The video generators a provider's key runs, each with one example clip's price on that provider. For OpenRouter,
 * undefined when its live catalog couldn't be read: the page then names none rather than guess.
 */
export function videoRows(provider: ProviderId, live: LiveVideoSpec[] | undefined, now = new Date()): VideoRow[] | undefined {
  if (provider === "openrouter" && !live) return undefined;
  const liveById = byId(live);
  return VIDEO_MODELS.filter(generator).flatMap((curated) => {
    const m = resolveModel(curated.id, liveById);
    const providers = providersOf(m, live);
    if (!providers.includes(provider)) return [];
    const clip = exampleClip(m);
    const usd = videoPrice(m, provider, { prompt: PROMPT, ...clip, aspectRatio: "16:9" }, now);
    return usd === undefined ? [] : [{ id: m.id, name: m.name, providers, clip, usd }];
  });
}

const imageSize = (m: ImageModel): ImageSize => (m.sizes.includes("1K") ? "1K" : (m.sizes[0] ?? "1K"));

/**
 * The image models a provider's key runs, with one square image's price there (1K where the model has it). For
 * OpenRouter, only the ones its live image catalog lists, and undefined when that catalog couldn't be read.
 */
export function imageRows(provider: ProviderId, live: LiveImageSpec[] | undefined): ImageRow[] | undefined {
  if (provider === "openrouter" && !live) return undefined;
  const listed = new Set(live?.map((s) => s.id));
  return IMAGE_MODELS.filter((m) => !m.caps.upscale).flatMap((m) => {
    const providers = modelProviders(m).filter((p) => p !== "openrouter" || listed.has(m.id));
    if (!providers.includes(provider)) return [];
    const size = imageSize(m);
    const q = quoteImage(m, { aspectRatio: "1:1", size, count: 1, references: 0 }, ALL_KEYS).quotes.find((x) => x.provider === provider);
    if (!q || q.refusal) return [];
    return [{ id: m.id, name: m.name, providers, size, usd: q.usd ?? "unpriced" }];
  });
}

/** Every video editor, with what editing a `sourceSec`-second clip at 720p costs on each provider that runs it. */
export function editorRows(live: LiveVideoSpec[] | undefined, sourceSec: number, now = new Date()): EditorRow[] {
  const liveById = byId(live);
  return VIDEO_MODELS.filter((m) => m.caps.videoEdit && !m.caps.upscale && !m.hidden).flatMap((curated) => {
    const m = resolveModel(curated.id, liveById);
    const req: VideoQuoteRequest = { prompt: "Make it snow", duration: sourceSec, resolution: exampleClip(m).resolution, videoSec: sourceSec };
    const prices = providersOf(m, live).flatMap((provider): ProviderPrice[] => {
      const usd = videoPrice(m, provider, req, now);
      return usd === undefined ? [] : [{ provider, usd }];
    });
    return prices.length > 0 ? [{ id: m.id, name: m.name, editSource: m.editSource, prices }] : [];
  });
}

/** Every motion-control model, with what a clip following a `seconds`-second reference video costs on fal. */
export function motionRows(seconds: number, now = new Date()): MotionRow[] {
  return VIDEO_MODELS.filter((m) => m.caps.motionControl && !m.hidden).flatMap((m) => {
    const usd = videoPrice(m, "fal", { prompt: PROMPT, duration: m.defaultDuration, videoSec: seconds }, now);
    return usd === undefined ? [] : [{ id: m.id, name: m.name, seconds, usd }];
  });
}

/** The cheapest known price among `prices`, with every provider that charges it. */
export function cheapestOf(prices: ProviderPrice[]): { usd: number; providers: ProviderId[] } | undefined {
  const known = prices.filter((p): p is { provider: ProviderId; usd: number } => typeof p.usd === "number");
  if (known.length === 0) return undefined;
  const usd = Math.min(...known.map((p) => p.usd));
  return { usd, providers: known.filter((p) => p.usd - usd < 0.0005).map((p) => p.provider) };
}
