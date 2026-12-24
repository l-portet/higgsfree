/**
 * What one clip costs on each provider, for the price pages (`/pay-per-clip`, the home page's About section).
 *
 * Every figure comes from `quoteVideo`, the function the composer and the engine use to price and route a run,
 * so a page built from this can't disagree with the price shown next to Generate. OpenRouter's side follows its
 * live catalog when one is passed (prices, and models it has dropped), exactly as `catalog.ts` merges it in the
 * browser; without one, the curated catalog is used as is.
 */
import { findVideoModel } from "@shared/models";
import type { ProviderId, VideoModel, VideoResolution } from "@shared/types";
import { buildVideoModel } from "./catalog";
import type { LiveVideoSpec } from "./openrouter";
import type { ProviderKeys } from "./providers";
import { quoteVideo } from "./video-cost";

/** One clip: the model and the settings that set its price. */
export interface ClipSpec {
  model: string;
  duration: number;
  resolution: VideoResolution;
  audio: boolean;
}

export interface ClipColumn {
  key: string;
  /** Short header, e.g. "Fast, 720p". */
  label: string;
  clip: ClipSpec;
}

export interface ClipTableSpec {
  id: string;
  /** The model family, e.g. "Veo 3.1". */
  title: string;
  /** What every column has in common, e.g. "8-second clip, with sound". */
  caption: string;
  columns: ClipColumn[];
}

/**
 * One provider's price for a column: USD, `"unpriced"` when it offers the clip but publishes no price the app can
 * read, or `null` when it doesn't offer that clip.
 */
export type ClipCell = number | "unpriced" | null;

export interface ClipTable extends ClipTableSpec {
  rows: { provider: ProviderId; cells: ClipCell[] }[];
}

/** The tables as a page shows them, with when and from what they were priced. */
export interface ClipPrices {
  tables: ClipTable[];
  /** When the tables were computed: the build, since the pages that show them are prerendered. */
  pricedAt: Date;
  /** OpenRouter's live catalog was read; otherwise its side comes from the curated catalog. */
  openRouterLive: boolean;
}

const veo = (model: string, resolution: VideoResolution): ClipSpec => ({ model, duration: 8, resolution, audio: true });
const kling = (model: string, resolution: VideoResolution, audio: boolean): ClipSpec => ({ model, duration: 5, resolution, audio });

/** The clips the pages price. Ids are curated video models (`src/shared/models.ts`); a test checks they exist. */
export const CLIP_TABLES: ClipTableSpec[] = [
  {
    id: "veo",
    title: "Veo 3.1",
    caption: "8-second clip, with sound",
    columns: [
      { key: "veo-720", label: "Veo 3.1, 720p", clip: veo("google/veo-3.1", "720p") },
      { key: "veo-1080", label: "Veo 3.1, 1080p", clip: veo("google/veo-3.1", "1080p") },
      { key: "fast-720", label: "Fast, 720p", clip: veo("google/veo-3.1-fast", "720p") },
      { key: "fast-1080", label: "Fast, 1080p", clip: veo("google/veo-3.1-fast", "1080p") },
      { key: "lite-720", label: "Lite, 720p", clip: veo("google/veo-3.1-lite", "720p") },
      { key: "lite-1080", label: "Lite, 1080p", clip: veo("google/veo-3.1-lite", "1080p") },
    ],
  },
  {
    // 1080p only: 480p is a draft on fal and a plain clip on APIMart, so the figures would not compare. No sound flag: no
    // provider has a sound switch for it.
    id: "kling45",
    title: "Kling 4.5",
    caption: "Preview model, 1080p",
    columns: [
      { key: "5s", label: "5 seconds", clip: { model: "fal/kling-v4.5", duration: 5, resolution: "1080p", audio: false } },
      { key: "10s", label: "10 seconds", clip: { model: "fal/kling-v4.5", duration: 10, resolution: "1080p", audio: false } },
    ],
  },
  {
    id: "kling",
    title: "Kling 3.0",
    caption: "5-second clip",
    columns: [
      { key: "std-silent", label: "Standard, 720p", clip: kling("kwaivgi/kling-v3.0-std", "720p", false) },
      { key: "std-audio", label: "Standard, 720p, with sound", clip: kling("kwaivgi/kling-v3.0-std", "720p", true) },
      { key: "pro-silent", label: "Pro, 1080p", clip: kling("kwaivgi/kling-v3.0-pro", "1080p", false) },
      { key: "pro-audio", label: "Pro, 1080p, with sound", clip: kling("kwaivgi/kling-v3.0-pro", "1080p", true) },
    ],
  },
  {
    // Sound does not change the price on any provider that runs it.
    id: "seedance26",
    title: "Seedance 2.6",
    caption: "5-second clip, with sound",
    columns: [
      { key: "720", label: "720p", clip: { model: "bytedance/seedance-2.6", duration: 5, resolution: "720p", audio: true } },
      { key: "1080", label: "1080p", clip: { model: "bytedance/seedance-2.6", duration: 5, resolution: "1080p", audio: true } },
      { key: "4k", label: "4K", clip: { model: "bytedance/seedance-2.6", duration: 5, resolution: "4K", audio: true } },
    ],
  },
  {
    id: "seedance",
    title: "Seedance 2.5",
    caption: "5-second clip at 720p, with sound",
    columns: [{ key: "720", label: "Seedance 2.5, 720p", clip: { model: "bytedance/seedance-2.5", duration: 5, resolution: "720p", audio: true } }],
  },
];

/**
 * The rows, in order. Wivy is left out: its one published API rate (Seedance 2.5 at 480p, from text) is not a clip these
 * tables price, so its row would only say "No price".
 */
export const PROVIDER_ORDER: ProviderId[] = ["openrouter", "fal", "kie", "apimart", "revana", "bytedance", "replicate"];
/** Every provider "has a key", so each one is quoted and none is skipped for want of one. */
export const ALL_KEYS: ProviderKeys = Object.fromEntries(PROVIDER_ORDER.map((p) => [p, true]));
/** Quotes need a prompt some providers would accept; its text doesn't change the price. */
export const PROMPT = "A slow dolly shot along a quiet beach at sunset";

/** The model as the browser would see it: the curated entry, merged with OpenRouter's live row when given one. */
export function resolveModel(id: string, live: Map<string, LiveVideoSpec> | undefined): VideoModel {
  const curated = findVideoModel(id);
  if (!curated) throw new Error(`clip-prices: no curated video model "${id}"`);
  if (!live) return curated;
  const spec = curated.offOpenRouter ? undefined : live.get(id);
  return spec ? buildVideoModel(spec, curated) : { ...curated, offOpenRouter: true };
}

/** Every table, priced. `live` is OpenRouter's video catalog (`GET /api/v1/videos/models`), when it could be read. */
export function clipPriceTables(live: LiveVideoSpec[] | undefined, now = new Date(), specs: ClipTableSpec[] = CLIP_TABLES): ClipTable[] {
  const liveById = live ? new Map(live.map((s) => [s.id, s])) : undefined;
  return specs.map((spec) => {
    const byProvider = new Map<ProviderId, ClipCell[]>();
    spec.columns.forEach((col, i) => {
      const model = resolveModel(col.clip.model, liveById);
      const { duration, resolution, audio } = col.clip;
      const quote = quoteVideo(model, { prompt: PROMPT, duration, resolution, audio, aspectRatio: "16:9" }, ALL_KEYS, now);
      for (const q of quote.quotes) {
        const cells = byProvider.get(q.provider) ?? spec.columns.map((): ClipCell => null);
        cells[i] = q.refusal ? null : (q.usd ?? "unpriced");
        byProvider.set(q.provider, cells);
      }
    });
    const rows = PROVIDER_ORDER.flatMap((provider) => {
      const cells = byProvider.get(provider);
      return cells?.some((c) => c !== null) ? [{ provider, cells }] : [];
    });
    return { ...spec, rows };
  });
}

/** The lowest and highest known price in one column, or undefined when nobody prices it. */
export function columnRange(table: ClipTable, key: string): { min: number; max: number } | undefined {
  const i = table.columns.findIndex((c) => c.key === key);
  if (i < 0) return undefined;
  const prices = table.rows.map((r) => r.cells[i]).filter((c): c is number => typeof c === "number");
  return prices.length > 0 ? { min: Math.min(...prices), max: Math.max(...prices) } : undefined;
}

/** Who has the lowest price in one column. Prices less than half a cent apart count as a tie, as in `PriceTable`. */
export function cheapestProviders(table: ClipTable, key: string): ProviderId[] {
  const min = columnRange(table, key)?.min;
  if (min === undefined) return [];
  return table.rows.filter((r) => (cellPrice(table, key, r.provider) ?? Infinity) - min < 0.005).map((r) => r.provider);
}

/** One provider's price in one column, when it has one. */
export function cellPrice(table: ClipTable, key: string, provider: ProviderId): number | undefined {
  const i = table.columns.findIndex((c) => c.key === key);
  const cell = table.rows.find((r) => r.provider === provider)?.cells[i];
  return typeof cell === "number" ? cell : undefined;
}

export function findTable(tables: ClipTable[], id: string): ClipTable {
  const t = tables.find((x) => x.id === id);
  if (!t) throw new Error(`clip-prices: no table "${id}"`);
  return t;
}
