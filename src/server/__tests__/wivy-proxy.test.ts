/**
 * The Wivy pass-through: only the calls the app makes reach Wivy, at exactly its API host; the key is forwarded once
 * and never echoed, logged or kept; Wivy's answers (and its `Retry-After`) come back as they are; a finished file is
 * read from the url Wivy's own result gave, without the key, and only from a public https host.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";
import { isWivyOutputUrl, WIVY_PROXY_MAX_BODY_BYTES, wivyOutputUrls } from "@shared/wivy-proxy";
import { mediaUrl, taskUrl } from "@/lib/wivy";
import * as route from "../../app/api/wivy/[...path]/route";
import { handleWivyProxy, wivyTarget } from "../wivy-proxy";

const ORIGIN = "https://higgsfree.example";
const KEY = "wivy_secret0123456789";
const AUTH = { Authorization: `Bearer ${KEY}` };
const IDEMPOTENCY = "3f2c1a9e-8b7d-4c6e-9f01-23456789abcd";
const SUBMIT_HEADERS = { ...AUTH, "Content-Type": "application/json", "Idempotency-Key": IDEMPOTENCY };
const ID = "7b0f5a52-1d9c-4c2e-8a51-0f6b2d3e4c5a";
const GENERATIONS = "/api/wivy/v1/generations";
const STATUS = `${GENERATIONS}/${ID}`;
const RESULT = `${STATUS}/result`;
const BALANCE = "/api/wivy/v1/balance";
const MEDIA = `/api/wivy/media/${ID}`;
const FILE = "https://cdn.wivy-files.example/out/clip.mp4?X-Signature=abc";

const call = (path: string, init: RequestInit = {}): Promise<Response> => handleWivyProxy(new Request(`${ORIGIN}${path}`, init));
const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
const submit = (init: RequestInit = {}): Promise<Response> => call(GENERATIONS, { method: "POST", headers: SUBMIT_HEADERS, body: JSON.stringify({ model: "seedance-2.5", mode: "text-to-video", input: { prompt: "a fox" } }), ...init });

let upstream: MockInstance<typeof fetch>;
let consoles: MockInstance[];

beforeEach(() => {
  upstream = vi.fn<typeof fetch>(async () => json(202, { data: { id: ID, status: "preparing", operation: null }, requestId: "req-1" }));
  vi.stubGlobal("fetch", upstream);
  consoles = (["log", "info", "warn", "error", "debug", "trace"] as const).map((m) => vi.spyOn(console, m));
});

afterEach(() => {
  // Nothing the pass-through does writes to the console, whatever happened.
  for (const c of consoles) expect(c).not.toHaveBeenCalled();
});

/** The one upstream call made, as `[url, init]`. */
function sent(): [string, RequestInit] {
  expect(upstream).toHaveBeenCalledTimes(1);
  const [url, init] = upstream.mock.calls[0] ?? [];
  return [String(url), init ?? {}];
}

describe("Wivy calls", () => {
  it("passes exactly the app's four calls on, to Wivy's API host and nowhere else", async () => {
    const body = JSON.stringify({ model: "seedance-2.5", mode: "text-to-video", input: { prompt: "a fox", resolution: "480p", duration_seconds: 5 } });
    expect((await call(GENERATIONS, { method: "POST", headers: SUBMIT_HEADERS, body })).status).toBe(202);
    const [url, init] = sent();
    expect(url).toBe("https://wivy.ai/api/v1/generations");
    expect(init).toMatchObject({ method: "POST", cache: "no-store", redirect: "manual", headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "Idempotency-Key": IDEMPOTENCY } });
    expect(new TextDecoder().decode(init.body as Uint8Array)).toBe(body);

    for (const [path, target] of [
      [STATUS, `https://wivy.ai/api/v1/generations/${ID}`],
      [RESULT, `https://wivy.ai/api/v1/generations/${ID}/result`],
      [BALANCE, "https://wivy.ai/api/v1/balance"],
    ] as const) {
      upstream.mockClear();
      await call(path, { headers: AUTH });
      expect(sent()).toEqual([target, expect.objectContaining({ method: "GET", headers: { Authorization: `Bearer ${KEY}` }, redirect: "manual" })]);
    }
  });

  it("sends nothing of the browser's request on but the key, the body and the idempotency key", async () => {
    await submit({ headers: { ...SUBMIT_HEADERS, Cookie: "session=1", "X-Forwarded-For": "1.2.3.4", "X-Wivy-Workspace": "other" } });
    expect(sent()[1].headers).toEqual({ Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", "Idempotency-Key": IDEMPOTENCY });
    upstream.mockClear();
    await call(STATUS, { headers: { ...AUTH, "Idempotency-Key": IDEMPOTENCY, Cookie: "a=b" } });
    expect(sent()[1].headers).toEqual({ Authorization: `Bearer ${KEY}` });
  });

  it("refuses every other path, method and query before anything leaves the server", async () => {
    const refused: [string, RequestInit, number][] = [
      // Wivy's other calls: models, runtime schemas, quotes, requests, uploads, assets.
      ["/api/wivy/v1/models", { headers: AUTH }, 404],
      ["/api/wivy/v1/models/seedance-2.5/runtime", { headers: AUTH }, 404],
      ["/api/wivy/v1/quotes", { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 404],
      ["/api/wivy/v1/requests", { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 404],
      ["/api/wivy/v1/assets/uploads", { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 404],
      [`${RESULT}/extra`, { headers: AUTH }, 404],
      [`${STATUS}/cancel`, { method: "POST", headers: SUBMIT_HEADERS }, 404],
      ["/api/wivy/v1/balance/extra", { headers: AUTH }, 404],
      ["/api/wivy/v2/balance", { headers: AUTH }, 404],
      ["/api/wivy", { headers: AUTH }, 404],
      ["/api/wivy/media", { headers: AUTH }, 404],
      [`${MEDIA}/1`, { headers: AUTH }, 404],
      // The right paths, the wrong way.
      [GENERATIONS, { headers: AUTH }, 405],
      [GENERATIONS, { method: "PUT", headers: SUBMIT_HEADERS, body: "{}" }, 405],
      [STATUS, { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 405],
      [RESULT, { method: "DELETE", headers: AUTH }, 405],
      [BALANCE, { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 405],
      [MEDIA, { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 405],
      [`${GENERATIONS}?wait=1`, { method: "POST", headers: SUBMIT_HEADERS, body: "{}" }, 400],
      [`${STATUS}?expand=operation`, { headers: AUTH }, 400],
      [`${BALANCE}?x=1`, { headers: AUTH }, 400],
      [`${MEDIA}?url=https://evil.example/`, { headers: AUTH }, 400],
    ];
    for (const [path, init, status] of refused) {
      const res = await call(path, init);
      expect([path, init.method ?? "GET", res.status]).toEqual([path, init.method ?? "GET", status]);
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("only polls ids of a safe shape", async () => {
    for (const id of ["abc", "a%2Fb0000000", "aaaa.bbbbbbb", "-leading-dash", "a b c d e f g", "a".repeat(129)]) {
      expect([id, (await call(`${GENERATIONS}/${id}`, { headers: AUTH })).status]).toEqual([id, 400]);
      expect([id, (await call(`/api/wivy/media/${id}`, { headers: AUTH })).status]).toEqual([id, 400]);
    }
    // A dot segment is resolved by the url before it is read, so it lands on a path that is not a call at all.
    expect((await call(`${GENERATIONS}/../balance/x`, { headers: AUTH })).status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
    expect(wivyTarget("GET", new URL(`${ORIGIN}${RESULT}`))).toEqual({ target: `https://wivy.ai/api/v1/generations/${ID}/result`, submit: false });
    // The urls the client polls and downloads are ones the pass-through takes.
    expect(taskUrl(ID)).toBe(STATUS);
    expect(mediaUrl(ID)).toBe(MEDIA);
    expect(() => taskUrl("../balance")).toThrow(/does not recognise/);
  });

  it("needs a Bearer key, a UUID idempotency key and a small JSON body to start a generation", async () => {
    expect((await call(BALANCE)).status).toBe(401);
    expect((await call(BALANCE, { headers: { Authorization: "Token x" } })).status).toBe(401);
    expect((await call(BALANCE, { headers: { Authorization: `Bearer ${KEY} extra` } })).status).toBe(401);
    expect((await call(MEDIA)).status).toBe(401);
    for (const idempotency of [undefined, "", "not-a-uuid", `${IDEMPOTENCY}x`, "3f2c1a9e8b7d4c6e9f0123456789abcd"]) {
      const headers: Record<string, string> = { ...AUTH, "Content-Type": "application/json" };
      if (idempotency !== undefined) headers["Idempotency-Key"] = idempotency;
      const res = await submit({ headers });
      expect([idempotency, res.status]).toEqual([idempotency, 400]);
      expect((await res.json()).error.code).toBe("IDEMPOTENCY_KEY_REQUIRED");
    }
    expect((await submit({ headers: { ...SUBMIT_HEADERS, "Content-Type": "text/plain" } })).status).toBe(415);
    const big = await submit({ body: JSON.stringify({ input: { prompt: "a".repeat(WIVY_PROXY_MAX_BODY_BYTES) } }) });
    expect(big.status).toBe(413);
    expect((await big.json()).error).toMatchObject({ code: "REQUEST_TOO_LARGE", message: expect.stringContaining("256 KB") });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("answers with Wivy's own status, body and Retry-After, so the browser shows its real errors", async () => {
    const validation = { error: { code: "VALIDATION_ERROR", message: "input.resolution must be one of 480p, 720p, 1080p", requestId: "req-2" } };
    upstream.mockResolvedValueOnce(json(422, validation, { "set-cookie": "a=b", "x-request-id": "req-2" }));
    const refused = await submit();
    expect(refused.status).toBe(422);
    // Only the content type (and Retry-After) is taken from Wivy's headers.
    expect(refused.headers.get("set-cookie")).toBeNull();
    expect(refused.headers.get("x-request-id")).toBeNull();
    expect(refused.headers.get("cache-control")).toBe("no-store");
    expect(await refused.json()).toEqual(validation);

    upstream.mockResolvedValueOnce(json(429, { error: { code: "RATE_LIMITED", message: "Slow down", requestId: "req-3" } }, { "retry-after": "7" }));
    const limited = await call(STATUS, { headers: AUTH });
    expect([limited.status, limited.headers.get("retry-after")]).toEqual([429, "7"]);
    // A Retry-After in no shape Wivy would send is not passed on.
    for (const odd of ["soon", "-1", "1234567"]) {
      upstream.mockResolvedValueOnce(json(429, {}, { "retry-after": odd }));
      expect([odd, (await call(STATUS, { headers: AUTH })).headers.get("retry-after")]).toEqual([odd, null]);
    }

    upstream.mockResolvedValueOnce(json(409, { error: { code: "RESULT_PENDING", message: "Not ready", requestId: "req-4" } }, { "retry-after": "Mon, 14 Dec 2026 10:00:05 GMT" }));
    const pending = await call(RESULT, { headers: AUTH });
    expect([pending.status, pending.headers.get("retry-after"), (await pending.json()).error.code]).toEqual([409, "Mon, 14 Dec 2026 10:00:05 GMT", "RESULT_PENDING"]);

    upstream.mockResolvedValueOnce(new Response("<html>bad gateway</html>", { status: 502, headers: { "content-type": "text/html" } }));
    const html = await call(STATUS, { headers: AUTH });
    expect([html.status, await html.text()]).toEqual([502, "<html>bad gateway</html>"]);
  });

  it("never echoes the key: not in its answers, not in an error, not kept for the next call", async () => {
    upstream.mockRejectedValueOnce(new Error(`connect ECONNREFUSED with Bearer ${KEY}`));
    const down = await call(BALANCE, { headers: AUTH });
    expect(down.status).toBe(502);
    expect(await down.text()).not.toContain(KEY);

    upstream.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    const slow = await call(STATUS, { headers: AUTH });
    expect([slow.status, (await slow.json()).error.code]).toEqual([504, "UPSTREAM_TIMEOUT"]);

    const answers = [await call(BALANCE), await call("/api/wivy/v1/nope", { headers: AUTH }), await submit({ headers: { ...SUBMIT_HEADERS, "Content-Type": "text/plain" } })];
    for (const res of answers) {
      expect(await res.text()).not.toContain(KEY);
      expect([...res.headers.values()].join(" ")).not.toContain(KEY);
    }
    // The next caller's request carries its own key only.
    upstream.mockClear();
    await call(BALANCE, { headers: { Authorization: "Bearer wivy_another" } });
    expect(sent()[1].headers).toEqual({ Authorization: "Bearer wivy_another" });
  });

  it("does not follow a redirect from Wivy (the key would go with it)", async () => {
    upstream.mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "https://evil.example/steal" } }));
    const res = await call(BALANCE, { headers: AUTH });
    expect([res.status, (await res.json()).error.code]).toEqual([502, "UPSTREAM_REDIRECT"]);
    expect(upstream).toHaveBeenCalledTimes(1);
  });
});

describe("finished files", () => {
  /** Wivy's result first, then the file host. */
  function results(...answers: Response[]): void {
    upstream.mockReset();
    for (const a of answers) upstream.mockResolvedValueOnce(a);
  }
  const result = (outputs: unknown, extra: Record<string, unknown> = {}): Response => json(200, { data: { outputs, ...extra }, requestId: "req-r" });

  it("reads the result with the key, then streams the file from Wivy's url without it", async () => {
    results(result([{ url: FILE, kind: "video" }]), new Response("MP4BYTES", { status: 200, headers: { "content-type": "video/mp4", "set-cookie": "x=y" } }));
    const res = await call(MEDIA, { headers: AUTH });
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("MP4BYTES");
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect(res.headers.get("content-security-policy")).toBe("default-src 'none'; sandbox");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("set-cookie")).toBeNull();
    const [first, second] = upstream.mock.calls;
    expect(String(first?.[0])).toBe(`https://wivy.ai/api/v1/generations/${ID}/result`);
    expect(first?.[1]).toMatchObject({ headers: { Authorization: `Bearer ${KEY}` }, redirect: "manual" });
    expect(String(second?.[0])).toBe(FILE);
    // The file host never sees the key.
    expect(second?.[1]?.headers).toBeUndefined();
    expect(second?.[1]).toMatchObject({ redirect: "manual", cache: "no-store" });
  });

  it("takes an output as a url or an object holding one; the first output is the file", async () => {
    expect(wivyOutputUrls([FILE, "https://b.example/2.mp4"])).toEqual([FILE, "https://b.example/2.mp4"]);
    expect(wivyOutputUrls([{ url: FILE }, { signedUrl: "https://b.example/2.mp4", type: "video/mp4" }])).toEqual([FILE, "https://b.example/2.mp4"]);
    expect(wivyOutputUrls({ url: FILE })).toEqual([FILE]);
    expect(wivyOutputUrls([{ url: "http://plain.example/a.mp4" }, 3, null, "ftp://x"])).toEqual([]);
    expect(wivyOutputUrls(undefined)).toEqual([]);

    results(result(["https://cdn.example/a.webp"]), new Response("PNG", { status: 200, headers: { "content-type": "text/html" } }));
    const res = await call(MEDIA, { headers: AUTH });
    // Served from this origin: never a page, whatever the file host says.
    expect([res.status, res.headers.get("content-type")]).toEqual([200, "application/octet-stream"]);
  });

  it("passes Wivy's refusals and 'not ready' on, and ends with a fixed error when there is no file", async () => {
    results(json(409, { error: { code: "RESULT_PENDING", message: "Not ready", requestId: "r" } }, { "retry-after": "5" }));
    const pending = await call(MEDIA, { headers: AUTH });
    expect([pending.status, pending.headers.get("retry-after"), (await pending.json()).error.code]).toEqual([409, "5", "RESULT_PENDING"]);
    expect(upstream).toHaveBeenCalledTimes(1);

    results(result([], { pending: true }));
    expect((await (await call(MEDIA, { headers: AUTH })).json()).error.code).toBe("RESULT_PENDING");

    results(json(401, { error: { code: "INVALID_API_KEY", message: "A valid API key is required.", requestId: "r" } }));
    expect((await call(MEDIA, { headers: AUTH })).status).toBe(401);

    results(result([]));
    const none = await call(MEDIA, { headers: AUTH });
    expect([none.status, (await none.json()).error.code]).toEqual([502, "NO_OUTPUT"]);
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it("fetches only a public https host, and follows only redirects to one", async () => {
    // A plain http url is not even read as an output.
    expect(isWivyOutputUrl("http://cdn.example/a.mp4")).toBe(false);
    results(result(["http://cdn.example/a.mp4"]));
    expect((await (await call(MEDIA, { headers: AUTH })).json()).error.code).toBe("NO_OUTPUT");
    for (const bad of ["https://127.0.0.1/a.mp4", "https://0x7f.1/a.mp4", "https://[::1]/a.mp4", "https://localhost/a.mp4", "https://intranet/a.mp4", "https://files.internal/a.mp4", "https://x.local/a.mp4", "https://user:pw@cdn.example/a.mp4", "https://cdn.example:8443/a.mp4"]) {
      expect([bad, isWivyOutputUrl(bad)]).toEqual([bad, false]);
      results(result([bad]));
      const res = await call(MEDIA, { headers: AUTH });
      expect([bad, res.status, (await res.json()).error.code]).toEqual([bad, 502, "OUTPUT_HOST_NOT_ALLOWED"]);
      expect(upstream).toHaveBeenCalledTimes(1);
    }
    expect(isWivyOutputUrl(FILE)).toBe(true);

    results(result([FILE]), new Response(null, { status: 302, headers: { location: "https://other-cdn.example/b.mp4" } }), new Response("OK", { status: 200, headers: { "content-type": "video/mp4" } }));
    expect(await (await call(MEDIA, { headers: AUTH })).text()).toBe("OK");
    expect(String(upstream.mock.calls[2]?.[0])).toBe("https://other-cdn.example/b.mp4");

    results(result([FILE]), new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest/meta-data" } }));
    const metadata = await call(MEDIA, { headers: AUTH });
    expect([metadata.status, (await metadata.json()).error.code]).toEqual([502, "REDIRECT_NOT_ALLOWED"]);
    expect(upstream).toHaveBeenCalledTimes(2);

    results(result([FILE]), new Response("gone", { status: 403 }));
    const expired = await call(MEDIA, { headers: AUTH });
    expect([expired.status, (await expired.json()).error.code]).toEqual([403, "FILE_HOST_ERROR"]);
  });
});

describe("route", () => {
  it("serves GET and POST from the same handler; no other method, on Node's runtime", () => {
    expect(route.GET).toBe(handleWivyProxy);
    expect(route.POST).toBe(handleWivyProxy);
    expect(Object.keys(route).sort()).toEqual(["GET", "POST", "maxDuration"]);
    expect(route.maxDuration).toBeGreaterThan(100);
  });
});
