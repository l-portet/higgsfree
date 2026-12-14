/** Wivy: the request Seedance 2.5 gets, what it refuses, its published price, when a run goes there, and where the key may go. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { findVideoModel, IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import type { VideoModel } from "@shared/types";
import { WIVY_MODELS } from "@shared/wivy-models";
import { modelProviders, PROVIDER_IDS } from "../providers";
import { TASK_PROVIDERS } from "../task-providers";
import { quoteVideo, routeQuotes } from "../video-cost";
import { assertWivyOrigin, download, generation, idempotencyKey, MAX_RETRY_AFTER_MS, retryAfterMs, submit, taskUrl, testKey, WIVY_KEY_REJECTED, WIVY_NO_SERVER, WivyDownloadBlockedError, wivyError, WivyOriginError } from "../wivy";
import { buildWivyVideoPayload } from "../wivy-payloads";
import { estimateWivyVideoCost } from "../wivy-pricing";

const video = (id: string): VideoModel => {
  const m = findVideoModel(id);
  if (!m) throw new Error(`catalog has no ${id}`);
  return m;
};
const SEEDANCE = "bytedance/seedance-2.5";
const vid = (req: Partial<Parameters<typeof buildWivyVideoPayload>[1]> = {}, media: Parameters<typeof buildWivyVideoPayload>[2] = {}) =>
  buildWivyVideoPayload(video(SEEDANCE), { prompt: "a fox runs", duration: 5, ...req }, media);
const ALL_KEYS = Object.fromEntries(PROVIDER_IDS.map((p) => [p, true]));
const ID = "7b0f5a52-1d9c-4c2e-8a51-0f6b2d3e4c5a";

describe("routes", () => {
  it("only Seedance 2.5 is routed (the one model id Wivy's docs confirm), as unverified, and Wivy comes last", () => {
    const routed = [...VIDEO_MODELS, ...IMAGE_MODELS].filter((m) => "wivy" in m && m.wivy);
    expect(routed.map((m) => m.id)).toEqual([SEEDANCE]);
    for (const m of VIDEO_MODELS.filter((v) => v.wivy)) {
      expect(m.wivy).toEqual({ model: "seedance-2.5", verified: false });
      expect(WIVY_MODELS[m.wivy?.model ?? ""]?.kind).toBe(m.kind);
      expect(modelProviders(m).at(-1)).toBe("wivy");
    }
    expect(Object.keys(WIVY_MODELS)).toEqual(["seedance-2.5"]);
    expect(PROVIDER_IDS.at(-1)).toBe("wivy");
  });
});

describe("video requests", () => {
  it("Seedance 2.5 from text: the documented one-step body, the resolution as Wivy writes it, the ratio when one is picked", () => {
    expect(vid({ resolution: "480p", aspectRatio: "9:16" })).toMatchObject({
      body: { model: "seedance-2.5", mode: "text-to-video", input: { prompt: "a fox runs", duration_seconds: 5, resolution: "480p", aspect_ratio: "9:16" } },
      params: { duration: 5, resolution: "480p", aspectRatio: "9:16" },
    });
    // No ratio given: none sent. No resolution: the catalog's default. No sound field, and no sound recorded.
    const plain = vid({ prompt: "  a fox  " });
    expect(plain.body.input).toEqual({ prompt: "a fox", duration_seconds: 5, resolution: "720p" });
    expect(plain.params).toEqual({ duration: 5, resolution: "720p" });
    expect(vid({ audio: true }).body.input).not.toHaveProperty("generate_audio");
    // Lengths snap to the catalog's (4 to 30 s).
    expect(vid({ duration: 30 }).body.input.duration_seconds).toBe(30);
    expect(vid({ duration: 2 }).body.input.duration_seconds).toBe(4);
  });

  it("refuses what Wivy cannot take from here, which sends the run elsewhere", () => {
    expect(() => vid({}, { firstFrame: "https://frame" })).toThrow("Takes no frames from here (text to video only)");
    expect(() => vid({}, { firstFrame: "https://frame", lastFrame: "https://frame" })).toThrow("Takes no frames");
    expect(() => vid({}, { references: ["https://ref"] })).toThrow("Takes no style references from here");
    expect(() => vid({}, { referenceVideos: ["https://video"] })).toThrow("Takes no reference video or audio");
    expect(() => vid({}, { referenceAudios: ["https://audio"] })).toThrow("Takes no reference video or audio");
    expect(() => vid({ audio: false })).toThrow("Can't turn the sound off");
    expect(() => vid({ prompt: "   " })).toThrow("Needs a prompt");
    expect(() => vid({ aspectRatio: "2:3" })).toThrow("Takes no 2:3");
    expect(() => buildWivyVideoPayload(video("google/veo-3.1"), { prompt: "p", duration: 8 }, {})).toThrow("Veo 3.1 is not available on Wivy");
  });
});

describe("prices", () => {
  it("only the published API rate: Seedance 2.5 text-to-video at 480p, $0.04 a second", () => {
    const m = video(SEEDANCE);
    expect(estimateWivyVideoCost(m, { duration: 5, resolution: "480p" })).toBeCloseTo(0.2);
    expect(estimateWivyVideoCost(m, { duration: 12, resolution: "480p", aspectRatio: "16:9", audio: true })).toBeCloseTo(0.48);
    // 720p: Wivy publishes no API rate for it, so no price (the Creative plan's credit rates are not API prices).
    expect(estimateWivyVideoCost(m, { duration: 5, resolution: "720p" })).toBeUndefined();
    // A request Wivy refuses has no price either.
    expect(estimateWivyVideoCost(m, { duration: 5, resolution: "480p", firstFrame: true })).toBeUndefined();
    expect(WIVY_MODELS["seedance-2.5"]?.usdPerSecond).toEqual({ "text-to-video": { "480p": 0.04 } });
  });
});

describe("routing", () => {
  const seedance = (): VideoModel => video(SEEDANCE);

  it("with every key, a 480p clip from text goes to Wivy, the cheapest", () => {
    const q = quoteVideo(seedance(), { prompt: "p", duration: 5, resolution: "480p", aspectRatio: "16:9", audio: true }, ALL_KEYS);
    expect(q).toMatchObject({ provider: "wivy", reason: "cheaper" });
    expect(q.quotes.find((x) => x.provider === "wivy")?.usd).toBeCloseTo(0.2);
    for (const other of q.quotes.filter((x) => x.provider !== "wivy" && x.usd !== undefined)) expect(other.usd, other.provider).toBeGreaterThan(0.2);
  });

  it("an unpriced Wivy route (720p) is never picked over a priced one", () => {
    const q = quoteVideo(seedance(), { prompt: "p", duration: 5, resolution: "720p", aspectRatio: "16:9", audio: true }, ALL_KEYS);
    const wivy = q.quotes.find((x) => x.provider === "wivy");
    expect(wivy).toMatchObject({ noKey: false });
    expect(wivy?.usd).toBeUndefined();
    expect(wivy?.refusal).toBeUndefined();
    expect(q.provider).not.toBe("wivy");
    expect(q.reason).toBe("cheaper");
    // Even with just one priced provider beside it.
    expect(quoteVideo(seedance(), { prompt: "p", duration: 5, resolution: "720p" }, { wivy: true, replicate: true })).toMatchObject({ provider: "replicate", reason: "cheaper" });
  });

  it("when no provider has a price, Wivy runs it last: only when it is the only one with a key", () => {
    // Every ready provider unpriced: the first in the catalog's order runs it, and Wivy is last in that order.
    const unpriced = modelProviders(seedance()).map((provider) => ({ provider, noKey: false }));
    expect(routeQuotes(unpriced)).toEqual({ provider: "openrouter", reason: "unpriced" });
    expect(routeQuotes(unpriced.filter((q) => q.provider === "bytedance" || q.provider === "wivy"))).toEqual({ provider: "bytedance", reason: "unpriced" });
    expect(routeQuotes([{ provider: "wivy", noKey: false }, { provider: "bytedance", noKey: true }])).toEqual({ provider: "wivy", reason: "one-ready" });
    // With only a Wivy key, it runs the 720p clip it has no price for.
    expect(quoteVideo(seedance(), { prompt: "p", duration: 5, resolution: "720p" }, { wivy: true })).toMatchObject({ provider: "wivy", reason: "one-ready" });
  });

  it("a request Wivy refuses is quoted with the reason and goes elsewhere", () => {
    const framed = quoteVideo(seedance(), { prompt: "p", duration: 5, resolution: "480p", firstFrame: true }, ALL_KEYS);
    expect(framed.quotes.find((x) => x.provider === "wivy")).toMatchObject({ refusal: "Takes no frames from here (text to video only)" });
    expect(framed.provider).not.toBe("wivy");
    const silent = quoteVideo(seedance(), { prompt: "p", duration: 5, resolution: "480p", audio: false }, { wivy: true, revana: true });
    expect(silent.quotes.find((x) => x.provider === "wivy")?.refusal).toContain("sound");
    expect(silent.provider).toBe("revana");
    // Only Wivy's key, and a frame: nobody can run it.
    expect(quoteVideo(seedance(), { prompt: "p", duration: 5, firstFrame: true }, { wivy: true })).toMatchObject({ reason: "none" });
  });
});

describe("client", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": typeof body === "string" ? "text/html" : "application/json", ...headers } });

  it("only ever calls the pass-through on this origin", () => {
    expect(assertWivyOrigin("/api/wivy/v1/balance")).toBe("/api/wivy/v1/balance");
    expect(assertWivyOrigin(`/api/wivy/media/${ID}`)).toBe(`/api/wivy/media/${ID}`);
    for (const url of ["https://wivy.ai/api/v1/balance", "https://evil.example/api/wivy/v1/balance", "/api/replicate/v1/account", "/api/wivy/v2/balance", "//evil.example/api/wivy/v1/balance"]) {
      expect(() => assertWivyOrigin(url), url).toThrow(WivyOriginError);
    }
    expect(taskUrl(ID)).toBe(`/api/wivy/v1/generations/${ID}`);
    expect(() => taskUrl("abc/../../balance")).toThrow(/does not recognise/);
  });

  it("starts a generation with one Idempotency-Key, and sends it again with the same key when the answer is lost", async () => {
    const fetched = vi.fn<typeof fetch>().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(answer(202, { data: { id: ID, status: "preparing", operation: null }, requestId: "r" }));
    vi.stubGlobal("fetch", fetched);
    const body = { model: "seedance-2.5", mode: "text-to-video", input: { prompt: "p" } };
    expect(await submit("wk", body)).toBe(ID);
    expect(fetched).toHaveBeenCalledTimes(2);
    const keys = fetched.mock.calls.map(([url, init]) => {
      expect(url).toBe("/api/wivy/v1/generations");
      expect(init).toMatchObject({ method: "POST", body: JSON.stringify(body) });
      const h = new Headers(init?.headers);
      expect(h.get("authorization")).toBe("Bearer wk");
      return h.get("idempotency-key");
    });
    expect(keys[0]).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(keys[1]).toBe(keys[0]);

    // Wivy's own refusal is not sent again, and a new call is a new generation (a new key).
    const refused = vi.fn<typeof fetch>(async () => answer(422, { error: { code: "VALIDATION_ERROR", message: "input.resolution is invalid", requestId: "req-9" } }));
    vi.stubGlobal("fetch", refused);
    await expect(submit("wk", body)).rejects.toMatchObject({ status: 400, error: "input.resolution is invalid (Wivy request req-9)", code: "VALIDATION_ERROR" });
    expect(refused).toHaveBeenCalledTimes(1);
    const again = vi.fn<typeof fetch>(async () => answer(202, { data: { id: ID } }));
    vi.stubGlobal("fetch", again);
    await submit("wk", body);
    expect(new Headers(again.mock.calls[0]?.[1]?.headers).get("idempotency-key")).not.toBe(keys[0]);
  });

  it("reads Wivy's errors, and says when this copy of the app has no server", async () => {
    expect(wivyError({ error: { code: "INVALID_API_KEY", message: "A valid API key is required.", requestId: "abc" } })).toEqual({ code: "INVALID_API_KEY", message: "A valid API key is required. (Wivy request abc)" });
    expect(wivyError("<html>")).toEqual({});
    const stub = (res: Response) => vi.stubGlobal("fetch", async () => res);
    stub(answer(404, "<!doctype html><title>404</title>"));
    await expect(testKey("wk")).rejects.toMatchObject({ status: 501, error: WIVY_NO_SERVER });
    stub(answer(401, { error: { code: "INVALID_API_KEY", message: "A valid API key is required.", requestId: "r" } }));
    await expect(testKey("wk")).rejects.toMatchObject({ status: 401, error: WIVY_KEY_REJECTED });
    // A key Wivy knows but that may not read the balance (no usage:read) is still a working key.
    stub(answer(403, { error: { code: "INSUFFICIENT_SCOPE", message: "Missing usage:read", requestId: "r" } }));
    await expect(testKey("wk")).resolves.toBeUndefined();
    stub(answer(200, { data: { anything: "1.00" }, requestId: "r" }));
    await expect(testKey("wk")).resolves.toBeUndefined();
    stub(answer(403, { error: { code: "INSUFFICIENT_SCOPE", message: "Missing requests:write", requestId: "r" } }));
    await expect(submit("wk", { model: "seedance-2.5", mode: "text-to-video", input: {} })).rejects.toMatchObject({ status: 403, error: expect.stringContaining("requests:write and requests:read") });
    // A pause longer than the client waits out in place: thrown at once, for the engine's next poll.
    stub(answer(429, { error: { code: "RATE_LIMITED", message: "Too many requests", requestId: "r" } }, { "retry-after": "60" }));
    await expect(generation("wk", taskUrl(ID))).rejects.toMatchObject({ status: 429 });
  });

  it("polls the status, then reads the result once it succeeded; the file is read through the pass-through", async () => {
    const url = taskUrl(ID);
    const sequence = (...responses: Response[]) => {
      const f = vi.fn<typeof fetch>();
      for (const r of responses) f.mockResolvedValueOnce(r);
      vi.stubGlobal("fetch", f);
      return f;
    };
    for (const status of ["preparing", "queued", "running"]) {
      const f = sequence(answer(200, { data: { id: ID, status, stage: "quote", operation: null } }));
      expect(await generation("wk", url)).toEqual({ status, urls: [] });
      expect(f).toHaveBeenCalledTimes(1);
    }
    const f = sequence(answer(200, { data: { id: ID, status: "succeeded" } }), answer(200, { data: { outputs: [{ url: "https://cdn.example/a.mp4" }] } }));
    expect(await generation("wk", url)).toEqual({ status: "succeeded", urls: [`/api/wivy/media/${ID}`] });
    expect(f.mock.calls.map(([u]) => u)).toEqual([url, `${url}/result`]);

    // An output in a shape the app does not know still goes to the media route, which says what went wrong.
    sequence(answer(200, { data: { status: "succeeded" } }), answer(200, { data: { outputs: [{ file: { href: 42 } }] } }));
    expect(await generation("wk", url)).toEqual({ status: "succeeded", urls: [`/api/wivy/media/${ID}`] });
    // Succeeded, outputs not stored yet: keep polling.
    sequence(answer(200, { data: { status: "succeeded" } }), answer(409, { error: { code: "RESULT_PENDING", message: "Not ready", requestId: "r" } }));
    expect(await generation("wk", url)).toEqual({ status: "storing", urls: [] });
    sequence(answer(200, { data: { status: "succeeded" } }), answer(200, { data: { outputs: [], pending: true } }));
    expect(await generation("wk", url)).toEqual({ status: "storing", urls: [] });
    sequence(answer(200, { data: { status: "succeeded" } }), answer(404, { error: { code: "GENERATION_FAILED", message: "No successful result", requestId: "r" } }));
    expect(await generation("wk", url)).toMatchObject({ status: "failed", error: expect.stringContaining("No successful result") });

    sequence(answer(200, { data: { status: "failed", error: { code: "CONTENT_POLICY", message: "The prompt was refused" } } }));
    expect(await generation("wk", url)).toEqual({ status: "failed", urls: [], error: "The prompt was refused" });
    sequence(answer(200, { data: { status: "failed" } }));
    expect((await generation("wk", url)).error).toBe("Wivy reported the generation failed");
    sequence(answer(200, { data: { status: "review", error: "Charge under review" } }));
    expect((await generation("wk", url)).error).toBe(`Wivy put generation ${ID} under review: Charge under review. It is not resubmitted; check it in your Wivy dashboard.`);
    await expect(generation("wk", "/api/wivy/v1/balance")).rejects.toBeInstanceOf(WivyOriginError);
  });

  it("maps Wivy's statuses for the engine: pending, done, failed; an unknown one keeps polling and is said once", async () => {
    const tp = TASK_PROVIDERS.wivy;
    const stub = (...responses: Response[]) => {
      const f = vi.fn<typeof fetch>();
      for (const r of responses) f.mockResolvedValueOnce(r);
      vi.stubGlobal("fetch", f);
    };
    const url = tp.taskUrl(ID);
    stub(answer(200, { data: { status: "queued" } }));
    expect(await tp.status("wk", url)).toEqual({ state: "pending", raw: "queued", urls: [] });
    stub(answer(200, { data: { status: "succeeded" } }), answer(409, { error: { code: "RESULT_PENDING", message: "x" } }));
    expect(await tp.status("wk", url)).toEqual({ state: "pending", raw: "storing", urls: [] });
    stub(answer(200, { data: { status: "succeeded" } }), answer(200, { data: { outputs: ["https://cdn.example/a.mp4"] } }));
    expect(await tp.status("wk", url)).toEqual({ state: "done", raw: "succeeded", urls: [`/api/wivy/media/${ID}`] });
    stub(answer(200, { data: { status: "review" } }));
    expect(await tp.status("wk", url)).toMatchObject({ state: "failed", raw: "review" });
    stub(answer(200, { data: { status: "thinking" } }));
    expect(await tp.status("wk", url)).toEqual({ state: "pending", raw: "unknown:thinking", urls: [] });
    expect(() => tp.image(IMAGE_MODELS[0] as never, { prompt: "p", aspectRatio: "auto", size: "1K" }, [])).toThrow("not available on Wivy");
    await expect(tp.uploadImage("wk", "data:image/png;base64,AAAA")).rejects.toMatchObject({ status: 400 });
  });

  it("waits out a short Retry-After once on a 429, then asks again; a long one, or a second 429, is left to the next poll", async () => {
    expect(retryAfterMs("7")).toBe(7000);
    expect(retryAfterMs("Mon, 14 Dec 2026 10:00:05 GMT", Date.parse("Mon, 14 Dec 2026 10:00:00 GMT"))).toBe(5000);
    expect(retryAfterMs("soon")).toBeUndefined();
    expect(retryAfterMs(null)).toBeUndefined();
    const limited = (after: string) => answer(429, { error: { code: "RATE_LIMITED", message: "Too many requests", requestId: "r" } }, { "retry-after": after });
    const url = taskUrl(ID);

    const once = vi.fn<typeof fetch>().mockResolvedValueOnce(limited("0")).mockResolvedValueOnce(answer(200, { data: { status: "running" } }));
    vi.stubGlobal("fetch", once);
    expect(await generation("wk", url)).toEqual({ status: "running", urls: [] });
    expect(once).toHaveBeenCalledTimes(2);

    const twice = vi.fn<typeof fetch>(async () => limited("0"));
    vi.stubGlobal("fetch", twice);
    await expect(generation("wk", url)).rejects.toMatchObject({ status: 429 });
    expect(twice).toHaveBeenCalledTimes(2);

    const long = vi.fn<typeof fetch>(async () => limited(String(MAX_RETRY_AFTER_MS / 1000 + 1)));
    vi.stubGlobal("fetch", long);
    await expect(generation("wk", url)).rejects.toMatchObject({ status: 429 });
    expect(long).toHaveBeenCalledTimes(1);

    // The generation start waits too, and asks again with the same idempotency key.
    const start = vi.fn<typeof fetch>().mockResolvedValueOnce(limited("0")).mockResolvedValueOnce(answer(202, { data: { id: ID } }));
    vi.stubGlobal("fetch", start);
    expect(await submit("wk", { model: "seedance-2.5", mode: "text-to-video", input: { prompt: "p" } })).toBe(ID);
    const keys = start.mock.calls.map(([, init]) => new Headers(init?.headers).get("idempotency-key"));
    expect(keys[1]).toBe(keys[0]);
  });

  it("makes a v4 UUID for the idempotency key even where crypto.randomUUID is missing (plain http)", () => {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    expect(idempotencyKey()).toMatch(uuid);
    const real = globalThis.crypto;
    vi.stubGlobal("crypto", { getRandomValues: (a: Uint8Array) => real.getRandomValues(a) });
    const keys = new Set(Array.from({ length: 20 }, () => idempotencyKey()));
    for (const k of keys) expect(k).toMatch(uuid);
    expect(keys.size).toBe(20);
  });

  it("downloads through the pass-through with the key; a file it can never read ends the job", async () => {
    const fetched = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(new Blob(["video"]), { status: 200, headers: { "content-type": "video/mp4" } }));
    vi.stubGlobal("fetch", fetched);
    expect((await download(`/api/wivy/media/${ID}`, undefined, "wk")).size).toBe(5);
    expect(fetched.mock.calls[0]?.[0]).toBe(`/api/wivy/media/${ID}`);
    expect(new Headers(fetched.mock.calls[0]?.[1]?.headers).get("authorization")).toBe("Bearer wk");
    // Never Wivy's own api path, nor a file host directly.
    await expect(download(`/api/wivy/v1/generations/${ID}`, undefined, "wk")).rejects.toBeInstanceOf(WivyOriginError);
    await expect(download("https://cdn.example/a.mp4", undefined, "wk")).rejects.toBeInstanceOf(WivyOriginError);
    await expect(download(`/api/wivy/media/${ID}`)).rejects.toMatchObject({ status: 401 });

    for (const code of ["OUTPUT_HOST_NOT_ALLOWED", "NO_OUTPUT", "REDIRECT_NOT_ALLOWED"]) {
      vi.stubGlobal("fetch", async () => answer(502, { error: { code, message: "no" } }));
      const err = await download(`/api/wivy/media/${ID}`, undefined, "wk").catch((e: unknown) => e);
      expect(err, code).toBeInstanceOf(WivyDownloadBlockedError);
      expect(TASK_PROVIDERS.wivy.endsJob(err)).toBe(true);
    }
    // The file host refusing the link (expired, a hiccup) is not about the key: a plain 502, retried with a fresh link.
    vi.stubGlobal("fetch", async () => answer(403, { error: { code: "FILE_HOST_ERROR", message: "Wivy's file host answered HTTP 403" } }));
    const hostRefused = await download(`/api/wivy/media/${ID}`, undefined, "wk").catch((e: unknown) => e);
    expect(hostRefused).toMatchObject({ status: 502, error: "Wivy file download failed (Wivy's file host answered HTTP 403)" });
    expect(TASK_PROVIDERS.wivy.endsJob(hostRefused)).toBe(false);
    // Not ready yet, or the file host hiccuped: retried, not the end.
    vi.stubGlobal("fetch", async () => answer(409, { error: { code: "RESULT_PENDING", message: "Not ready" } }));
    const pending = await download(`/api/wivy/media/${ID}`, undefined, "wk").catch((e: unknown) => e);
    expect(pending).toMatchObject({ status: 409 });
    expect(TASK_PROVIDERS.wivy.endsJob(pending)).toBe(false);
  });
});
