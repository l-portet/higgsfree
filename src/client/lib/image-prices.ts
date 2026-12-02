/**
 * What one image costs on each provider, for the `/image` page's About section. Like `clip-prices.ts`, every figure
 * comes from the composer's own quote (`quoteImage`), so the page can't disagree with the price next to Generate.
 * Image prices are the curated catalog's (OpenRouter's image catalog publishes no prices), so nothing is fetched.
 */
import { findImageModel } from "@shared/models";
import type { ImageSize, ProviderId } from "@shared/types";
import { quoteImage } from "./image-cost";
import type { ProviderKeys } from "./providers";

const PROVIDERS: ProviderId[] = ["openrouter", "fal", "kie", "apimart", "revana", "bytedance", "replicate"];
/** Every provider "has a key", so each one is quoted. */
const ALL_KEYS: ProviderKeys = Object.fromEntries(PROVIDERS.map((p) => [p, true]));

export interface ImagePrice {
  provider: ProviderId;
  usd: number;
}

/** Each provider's price for one square image at `size`, with no reference images; only providers that price it. */
export function imagePrices(modelId: string, size: ImageSize): ImagePrice[] {
  const model = findImageModel(modelId);
  if (!model) throw new Error(`image-prices: no curated image model "${modelId}"`);
  const quote = quoteImage(model, { aspectRatio: "1:1", size, count: 1, references: 0 }, ALL_KEYS);
  return quote.quotes.flatMap((q) => (q.usd !== undefined && !q.refusal ? [{ provider: q.provider, usd: q.usd }] : []));
}

/** The lowest and highest price across providers, or undefined when nobody prices it. */
export function imagePriceRange(modelId: string, size: ImageSize): { min: number; max: number } | undefined {
  const prices = imagePrices(modelId, size).map((p) => p.usd);
  return prices.length > 0 ? { min: Math.min(...prices), max: Math.max(...prices) } : undefined;
}
