/**
 * What an image costs on each provider that offers its model, and who runs it: the cheapest with a key that can take
 * the request (`routeQuotes`, the same rule as videos). The composer shows the price of the one that runs it; the
 * engine routes the run with the same rule.
 */
import type { ImageAspectRatio, ImageModel, ImageSize, ProviderId } from "@shared/types";
import { estimateImageCost } from "@shared/models";
import { buildApimartImagePayload } from "./apimart-payloads";
import { estimateApimartImageCost } from "./apimart-pricing";
import { buildFalImagePayload } from "./fal-payloads";
import { estimateFalImageCost } from "./fal-pricing";
import { buildKieImagePayload } from "./kie-payloads";
import { estimateKieImageCost } from "./kie-pricing";
import { modelProviders, type ProviderKeys } from "./providers";
import { buildReplicateImagePayload } from "./replicate-payloads";
import { estimateReplicateImageCost } from "./replicate-pricing";
import { buildRevanaImagePayload } from "./revana-payloads";
import { estimateRevanaImageCost } from "./revana-pricing";
import { routeQuotes, type ProviderQuote, type QuoteReason } from "./video-cost";

export interface ImageQuoteRequest {
  aspectRatio: ImageAspectRatio;
  size: ImageSize;
  count: number;
  /** How many reference images are attached. */
  references: number;
  /** Upscalers: the scale, and the image's size when known (fal's Topaz bills by the output's). */
  upscale?: number;
  /** Upscalers with a creative mode: it is on. */
  creative?: boolean;
  inputWidth?: number;
  inputHeight?: number;
}

export interface ImageQuote {
  /** One per provider that offers the model, OpenRouter first; `usd` is for the whole batch. */
  quotes: ProviderQuote[];
  /** Who runs it; undefined when no provider that takes the request has a key. */
  provider?: ProviderId;
  reason: QuoteReason;
  /** Set by `pinQuote`: `provider` was picked by hand rather than by price. */
  picked?: boolean;
}

function refusal(build: () => unknown): string | undefined {
  try {
    build();
    return undefined;
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

function priceOn(provider: ProviderId, model: ImageModel, req: ImageQuoteRequest): Pick<ProviderQuote, "usd" | "refusal"> {
  const withRefs = req.references > 0;
  const refs = Array.from({ length: req.references }, () => "https://ref");
  const usd = (v: number | undefined): Pick<ProviderQuote, "usd"> => (v === undefined ? {} : { usd: v });
  switch (provider) {
    case "openrouter":
      return usd(estimateImageCost(model, req.size, req.count, req.references));
    case "fal": {
      const why = refusal(() => buildFalImagePayload(model, { prompt: "", aspectRatio: req.aspectRatio, size: req.size, upscale: req.upscale, creative: req.creative }, refs));
      return why ? { refusal: why } : usd(estimateFalImageCost(model, req, req.count, req.references, { width: req.inputWidth, height: req.inputHeight }));
    }
    case "kie": {
      const why = refusal(() => buildKieImagePayload(model, { prompt: "", aspectRatio: req.aspectRatio, size: req.size, upscale: req.upscale, creative: req.creative }, refs));
      return why ? { refusal: why } : usd(estimateKieImageCost(model, req, req.count, req.references));
    }
    case "apimart": {
      const why = refusal(() => buildApimartImagePayload(model, { prompt: "", aspectRatio: req.aspectRatio, size: req.size }, refs));
      return why ? { refusal: why } : usd(estimateApimartImageCost(model, req, req.count, req.references));
    }
    case "revana": {
      const why = refusal(() => buildRevanaImagePayload(model, { prompt: "", aspectRatio: req.aspectRatio, size: req.size, upscale: req.upscale }, refs));
      return why ? { refusal: why } : usd(estimateRevanaImageCost(model, req, req.count, withRefs));
    }
    case "bytedance":
      // No image model has a ByteDance route: ModelArk's image API does not take a key from a browser (docs/BYTEDANCE.md).
      return { refusal: "Runs videos only" };
    case "replicate": {
      const why = refusal(() => buildReplicateImagePayload(model, { prompt: "", aspectRatio: req.aspectRatio, size: req.size, upscale: req.upscale }, refs));
      return why ? { refusal: why } : usd(estimateReplicateImageCost(model, req, req.count, withRefs));
    }
    case "wivy":
      // No image model has a Wivy route yet: none of Wivy's image model ids is in its public docs (docs/WIVY.md).
      return { refusal: "Runs videos only" };
  }
}

export function quoteImage(model: ImageModel, req: ImageQuoteRequest, keys: ProviderKeys): ImageQuote {
  const quotes = modelProviders(model).map((provider): ProviderQuote => ({ provider, noKey: !keys[provider], ...priceOn(provider, model, req) }));
  const { provider, reason } = routeQuotes(quotes);
  return provider ? { quotes, provider, reason } : { quotes, reason };
}
