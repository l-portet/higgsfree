/** GA events: production only, the first run once per profile, and a provider's name at most (never a key). */
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as api from "../api";
import { trackFirstGeneration } from "../analytics";
import { resetLiveModels } from "../openrouter";
import { writeJson } from "../storage";

const KEY = "sk-or-v1-abcdefghijklmnopqrstuvwxyz0123";

/** Each queued `gtag()` call, as a plain array. */
function sent(): unknown[][] {
  return (window.dataLayer ?? []).map((a) => Array.from(a as ArrayLike<unknown>));
}

beforeEach(() => {
  resetLiveModels();
  vi.stubGlobal("window", {});
  vi.stubEnv("NODE_ENV", "production");
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("offline");
  });
});

describe("analytics", () => {
  it("sends key_added for a provider that had no key, with its name and no key", async () => {
    await api.updateSettings({ apiKey: KEY });
    await api.updateSettings({ apiKey: KEY }); // same key again: not new
    await api.updateSettings({ keys: { fal: "fal-0123456789abcdef" } });
    expect(sent()).toEqual([
      ["event", "key_added", { provider: "openrouter", key_count: 1 }],
      ["event", "key_added", { provider: "fal", key_count: 2 }],
    ]);
    expect(JSON.stringify(sent())).not.toContain("abcdef");
  });

  it("sends first_generation once per profile", () => {
    trackFirstGeneration();
    trackFirstGeneration();
    expect(sent()).toEqual([["event", "first_generation", {}]]);
  });

  it("skips first_generation for a profile that finished a run before the event existed", () => {
    writeJson("higgsfree.persist", { askedAt: "2026-11-01T00:00:00.000Z", granted: true });
    trackFirstGeneration();
    expect(sent()).toEqual([]);
  });

  it("sends nothing outside production", async () => {
    vi.stubEnv("NODE_ENV", "development");
    await api.updateSettings({ apiKey: KEY });
    trackFirstGeneration();
    expect(sent()).toEqual([]);
  });
});
