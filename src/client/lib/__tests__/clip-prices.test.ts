import { describe, expect, it } from "vitest";
import { findVideoModel } from "@shared/models";
import { cheapestProviders, CLIP_TABLES, clipPriceTables, columnRange, findTable } from "../clip-prices";
import type { LiveVideoSpec } from "../openrouter";

const NOW = new Date("2026-12-02T12:00:00Z");

describe("clip price tables", () => {
  it("prices only curated models", () => {
    for (const t of CLIP_TABLES) for (const c of t.columns) expect(findVideoModel(c.clip.model), c.clip.model).toBeDefined();
  });

  it("gives every column at least two priced providers, and one row per provider with a cell per column", () => {
    for (const t of clipPriceTables(undefined, NOW)) {
      t.columns.forEach((col, i) => {
        const priced = t.rows.filter((r) => typeof r.cells[i] === "number");
        expect(priced.length, `${t.id}/${col.key}`).toBeGreaterThanOrEqual(2);
      });
      for (const r of t.rows) expect(r.cells).toHaveLength(t.columns.length);
      expect(new Set(t.rows.map((r) => r.provider)).size).toBe(t.rows.length);
    }
  });

  it("drops OpenRouter for a model its live catalog no longer lists, as the browser catalog does", () => {
    const veoOnly: LiveVideoSpec[] = [
      { id: "google/veo-3.1", resolutions: ["720p", "1080p"], aspectRatios: ["16:9", "9:16"], durations: [4, 6, 8], frames: ["first_frame", "last_frame"], audio: true, pricing: { duration_seconds_with_audio: "0.40", duration_seconds_without_audio: "0.20" } },
    ];
    const tables = clipPriceTables(veoOnly, NOW);
    expect(findTable(tables, "kling").rows.map((r) => r.provider)).not.toContain("openrouter");
    const veo = findTable(tables, "veo");
    const openrouter = veo.rows.find((r) => r.provider === "openrouter");
    expect(openrouter?.cells[0]).toBeCloseTo(3.2, 5); // 8 s × $0.40 with audio
    expect(openrouter?.cells[2]).toBeNull(); // Veo 3.1 Fast: not in this live catalog
  });

  it("prices Kling 4.5 by the second on the providers that run it, OpenRouter not among them", () => {
    const t = findTable(clipPriceTables(undefined, NOW), "kling45");
    expect(t.rows.map((r) => r.provider)).toEqual(["fal", "kie", "apimart"]);
    for (const r of t.rows) expect(r.cells[1]).toBeCloseTo(2 * (r.cells[0] as number), 5);
  });

  it("prices Seedance 2.6 on the three providers that run it (kie.ai delisted it), and calls OpenRouter and APIMart a tie", () => {
    const t = findTable(clipPriceTables(undefined, NOW), "seedance26");
    expect(t.rows.map((r) => r.provider)).toEqual(["openrouter", "fal", "apimart"]);
    for (const c of t.columns) expect(cheapestProviders(t, c.key), c.key).toEqual(["openrouter", "apimart"]);
    expect(cheapestProviders(t, "nope")).toEqual([]);
  });

  it("reports a column's range across providers", () => {
    const veo = findTable(clipPriceTables(undefined, NOW), "veo");
    const r = columnRange(veo, "fast-720");
    expect(r).toBeDefined();
    expect(r!.min).toBeLessThan(r!.max);
    expect(columnRange(veo, "nope")).toBeUndefined();
  });
});
