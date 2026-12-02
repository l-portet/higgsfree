import { clipPriceTables, type ClipPrices } from "@/lib/clip-prices";
import { LIVE_VIDEO_ENDPOINT, OPENROUTER_BASE, parseVideoSpec, type LiveVideoSpec } from "@/lib/openrouter";

/** OpenRouter's public video catalog (no key needed), or undefined when it can't be read: the build doesn't fail on it. */
async function liveVideoSpecs(): Promise<LiveVideoSpec[] | undefined> {
  try {
    const res = await fetch(`${OPENROUTER_BASE}${LIVE_VIDEO_ENDPOINT}`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return undefined;
    const body = (await res.json()) as { data?: unknown };
    const rows = Array.isArray(body.data) ? body.data : [];
    const specs = rows
      .filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null && typeof (r as { id?: unknown }).id === "string")
      .map(parseVideoSpec);
    return specs.length > 0 ? specs : undefined;
  } catch {
    return undefined;
  }
}

let pending: Promise<ClipPrices> | undefined;

/**
 * The per-clip price tables, computed once per build (the pages that use them are static). Server-only: it reads
 * OpenRouter's catalog at build time, the way the app reads it in the browser at startup.
 */
export function loadClipPrices(): Promise<ClipPrices> {
  pending ??= (async () => {
    const live = await liveVideoSpecs();
    const pricedAt = new Date();
    return { tables: clipPriceTables(live, pricedAt), pricedAt, openRouterLive: live !== undefined };
  })();
  return pending;
}

/** "2 December 2026", the way the pages date their figures. */
export function formatPriceDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
