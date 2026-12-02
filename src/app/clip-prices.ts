import { clipPriceTables, type ClipPrices } from "@/lib/clip-prices";
import { loadLiveCatalog } from "./live-catalog";

let pending: Promise<ClipPrices> | undefined;

/**
 * The per-clip price tables, computed once per build (the pages that use them are static). Server-only: it reads
 * OpenRouter's catalog at build time, the way the app reads it in the browser at startup.
 */
export function loadClipPrices(): Promise<ClipPrices> {
  pending ??= (async () => {
    const live = (await loadLiveCatalog()).video;
    const pricedAt = new Date();
    return { tables: clipPriceTables(live, pricedAt), pricedAt, openRouterLive: live !== undefined };
  })();
  return pending;
}

/** "2 December 2026", the way the pages date their figures. */
export function formatPriceDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
