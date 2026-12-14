/**
 * Wivy end to end, through the app's real pass-through (`src/server/wivy-proxy.ts`) to a mocked Wivy (and the other
 * providers): a Seedance 2.5 clip from text started as a one-step generation with its Idempotency-Key, polled through
 * Wivy's steps and its "result not stored yet", the file read by the server from the url Wivy gave and stored; the
 * routing against the other keys; failures (a failed generation, a refused input, a file on a host the server does
 * not fetch) and the key test.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Generation } from "@shared/types";
import * as api from "@/lib/api";
import { WIVY_NO_BALANCE_API } from "@/lib/balances";
import { getMediaBlob } from "@/lib/db/media";
import { cancelAllJobs } from "@/lib/engine";
import { limits, timing } from "@/lib/engine/constants";
import { subscribeEvents } from "@/lib/live";
import { resetLiveModels } from "@/lib/openrouter";
import { setProviderKey } from "@/lib/settings";
import { APIMART_KEY, installMockOpenRouter, PNG_2X2, REVANA_KEY, sleep, waitFor, WIVY_FILES, WIVY_KEY, type MockOpenRouter } from "./mock-openrouter";

let mock: MockOpenRouter;
const received: Generation[] = [];
let unsubscribe: () => void = () => undefined;

beforeEach(() => {
  mock = installMockOpenRouter();
  timing.pollIntervalMs = 5;
  limits.maxActiveJobs = 8;
  resetLiveModels();
  received.length = 0;
  unsubscribe = subscribeEvents((ev) => {
    if (ev.type === "generation") received.push(ev.generation);
  });
});

afterEach(async () => {
  unsubscribe();
  cancelAllJobs();
  await sleep(10);
});

const latest = (id: string): Generation | undefined => received.filter((g) => g.id === id).at(-1);
const BEARER = `Bearer ${WIVY_KEY}`;
/** The calls as the browser makes them: to the pass-through on its own origin. */
const PROXY = "/api/wivy/v1";
const SEEDANCE = "bytedance/seedance-2.5";

describe("Wivy videos", () => {
  it("starts Seedance 2.5 from text, polls it through Wivy's steps and stores the clip the server reads from Wivy's file host", async () => {
    setProviderKey("wivy", WIVY_KEY);
    const g = (await api.generateVideo({ prompt: "a fox in the snow", model: SEEDANCE, duration: 6, resolution: "480p", aspectRatio: "9:16" })).generations[0];
    expect(g).toMatchObject({ status: "running", provider: "wivy", providerJobId: "gen-0001-0000", params: { duration: 6, resolution: "480p", aspectRatio: "9:16" } });
    expect(g?.params).not.toHaveProperty("audio");

    // The browser sends the key to its own origin only; the pass-through hands it to Wivy's API host.
    expect(mock.seen.filter((s) => s.auth === BEARER).map((s) => s.host)).toEqual(expect.arrayContaining(["localhost", "wivy.ai"]));
    expect(mock.seen.filter((s) => s.auth === BEARER && !["localhost", "wivy.ai"].includes(s.host))).toEqual([]);
    const start = mock.wivy("/api/v1/generations");
    expect(start).toEqual([expect.objectContaining({ method: "POST", host: "wivy.ai", auth: BEARER })]);
    expect(start[0]?.body).toEqual({ model: "seedance-2.5", mode: "text-to-video", input: { prompt: "a fox in the snow", duration_seconds: 6, resolution: "480p", aspect_ratio: "9:16" } });
    expect(start[0]?.idempotency).toMatch(/^[0-9a-f-]{36}$/);
    expect(mock.app(`${PROXY}/generations`)[0]?.idempotency).toBe(start[0]?.idempotency);

    await waitFor(() => latest(g?.id ?? "")?.status === "completed");
    const done = latest(g?.id ?? "");
    // Wivy's docs do not name the fields that say what a run cost: nothing is recorded.
    expect(done?.costUsd).toBeUndefined();
    // Polled until succeeded, the result read until it listed the output (one RESULT_PENDING first).
    expect(mock.wivy("/api/v1/generations/gen-0001-0000").length).toBeGreaterThanOrEqual(4);
    expect(mock.app(`${PROXY}/generations/gen-0001-0000/result`).length).toBeGreaterThanOrEqual(2);
    // The file: asked of the server with the key, read by the server from Wivy's host without it.
    expect(mock.app("/api/wivy/media/gen-0001-0000")).toEqual([expect.objectContaining({ method: "GET", auth: BEARER })]);
    const file = mock.wivy("/out/gen-0001-0000.mp4");
    expect(file).toEqual([expect.objectContaining({ method: "GET", host: new URL(WIVY_FILES).hostname })]);
    expect(file[0]?.auth).toBeUndefined();
    expect((await getMediaBlob(done?.output?.id ?? ""))?.size).toBeGreaterThan(0);
  });

  it("goes to Wivy at 480p (its published $0.04/s is the cheapest), not at 720p (no published rate)", async () => {
    setProviderKey("openrouter", "test-key");
    setProviderKey("revana", REVANA_KEY);
    setProviderKey("apimart", APIMART_KEY);
    setProviderKey("wivy", WIVY_KEY);
    const cheap = (await api.generateVideo({ prompt: "a fox", model: SEEDANCE, duration: 5, resolution: "480p", aspectRatio: "16:9" })).generations[0];
    expect(cheap?.provider).toBe("wivy");
    const hd = (await api.generateVideo({ prompt: "a fox", model: SEEDANCE, duration: 5, resolution: "720p", aspectRatio: "16:9" })).generations[0];
    expect(hd?.provider).not.toBe("wivy");
    expect(mock.wivy("/api/v1/generations")).toHaveLength(1);
  });

  it("a frame, or the sound off, keeps the run off Wivy: with only a Wivy key, it cannot run", async () => {
    setProviderKey("wivy", WIVY_KEY);
    const frame = (await api.upload(new Blob([PNG_2X2], { type: "image/png" }))).media.id;
    await expect(api.generateVideo({ prompt: "a fox", model: SEEDANCE, duration: 5, firstFrame: frame })).rejects.toMatchObject({ status: 400, error: expect.stringContaining("frames") });
    await expect(api.generateVideo({ prompt: "a fox", model: SEEDANCE, duration: 5, audio: false })).rejects.toMatchObject({ status: 400, error: expect.stringContaining("sound") });
    expect(mock.wivy("/api/v1/generations")).toHaveLength(0);
  });

  it("a failed generation ends with Wivy's reason; a refused input is a 400 with what Wivy said", async () => {
    setProviderKey("wivy", WIVY_KEY);
    const g = (await api.generateVideo({ prompt: "WIVY_FAIL", model: SEEDANCE, duration: 5, resolution: "480p" })).generations[0];
    await waitFor(() => latest(g?.id ?? "")?.status === "failed");
    expect(latest(g?.id ?? "")?.error).toContain("refused by the model");

    await expect(api.generateVideo({ prompt: "WIVY_INVALID", model: SEEDANCE, duration: 5, resolution: "480p" })).rejects.toMatchObject({
      status: 400,
      error: expect.stringContaining("aspect_ratio must be one of"),
    });
  });

  it("an output on a host the server does not fetch ends the run at once, and nothing is fetched from it", async () => {
    setProviderKey("wivy", WIVY_KEY);
    const g = (await api.generateVideo({ prompt: "WIVY_BLOCKED", model: SEEDANCE, duration: 5, resolution: "480p" })).generations[0];
    await waitFor(() => latest(g?.id ?? "")?.status === "failed");
    expect(latest(g?.id ?? "")?.error).toContain("can't download it");
    await sleep(30);
    expect(mock.seen.filter((s) => s.host === "10.0.0.8")).toHaveLength(0);
    expect(mock.app(`/api/wivy/media/${g?.providerJobId}`)).toHaveLength(1);
  });

  it("an output in a shape the app does not read ends the run saying it is in the Wivy dashboard, not 'no video url'", async () => {
    setProviderKey("wivy", WIVY_KEY);
    const g = (await api.generateVideo({ prompt: "WIVY_ODD", model: SEEDANCE, duration: 5, resolution: "480p" })).generations[0];
    await waitFor(() => latest(g?.id ?? "")?.status === "failed");
    expect(latest(g?.id ?? "")?.error).toBe(`Wivy made generation ${g?.providerJobId}, but higgsfree can't download it (Wivy's result has no output file). It is in your Wivy dashboard.`);
    await sleep(30);
    expect(mock.app(`/api/wivy/media/${g?.providerJobId}`)).toHaveLength(1);
  });
});

describe("Wivy key", () => {
  it("the key test reads the balance (free); a wrong key is refused; no balance figure is shown", async () => {
    await expect(api.testProviderKey("wivy", WIVY_KEY)).resolves.toEqual({ ok: true });
    expect(mock.app(`${PROXY}/balance`)).toHaveLength(1);
    expect(mock.wivy("/api/v1/balance")[0]).toMatchObject({ host: "wivy.ai", auth: BEARER });
    await expect(api.testProviderKey("wivy", "wivy_wrong")).rejects.toMatchObject({ status: 401, error: "Invalid Wivy key" });

    setProviderKey("wivy", WIVY_KEY);
    const calls = mock.seen.length;
    expect((await api.getBalances(true)).wivy).toEqual({ ok: false, error: WIVY_NO_BALANCE_API });
    expect(mock.seen.length).toBe(calls);
  });
});
