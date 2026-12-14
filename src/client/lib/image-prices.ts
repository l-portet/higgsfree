/**
 * What one image costs on each provider, for the `/image` page's About section. Like `clip-prices.ts`, every figure
 * comes from the composer's own quote (`quoteImage`), so the page can't disagree with the price next to Generate.
 * Image prices are the curated catalog's (OpenRouter's image catalog publishes no prices), so nothing is fetched.
 */
import { findImageModel } from "@shared/models";
import type { ImageSize, ProviderId } from "@shared/types";
import { quoteImage } from "./image-cost";
import type { ProviderKeys } from "./providers";

const PROVIDERS: ProviderId[] = ["openrouter", "fal", "kie", "apimart", "revana", "bytedance", "replicate", "wivy"];
/** Every provider "has a key", so each one is quoted. */
const ALL_KEYS: ProviderKeys = Object.fromEntries(PROVIDERS.map((p) => [p, true]));

export interface ImagePrice {
  provider: ProviderId;
  usd: number;
}

/** Every provider's quote for one square image at `size`, with no reference images. */
function quotes(modelId: string, size: ImageSize) {
  const model = findImageModel(modelId);
  if (!model) throw new Error(`image-prices: no curated image model "${modelId}"`);
  return quoteImage(model, { aspectRatio: "1:1", size, count: 1, references: 0 }, ALL_KEYS).quotes.filter((q) => !q.refusal);
}

/** Each provider's price for one square image at `size`, with no reference images; only providers that price it. */
export function imagePrices(modelId: string, size: ImageSize): ImagePrice[] {
  return quotes(modelId, size).flatMap((q) => (q.usd !== undefined ? [{ provider: q.provider, usd: q.usd }] : []));
}

/** The providers that run the model at `size` but publish no per-image price the app can show before a run (token billing). */
export function imageUnpriced(modelId: string, size: ImageSize): ProviderId[] {
  return quotes(modelId, size).flatMap((q) => (q.usd === undefined ? [q.provider] : []));
}

/** The lowest and highest price across providers, or undefined when nobody prices it. */
export function imagePriceRange(modelId: string, size: ImageSize): { min: number; max: number } | undefined {
  const prices = imagePrices(modelId, size).map((p) => p.usd);
  return prices.length > 0 ? { min: Math.min(...prices), max: Math.max(...prices) } : undefined;
}
