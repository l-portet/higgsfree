/**
 * The Wivy pass-through (`src/app/api/wivy/[...path]/route.ts`): Wivy's API answers no browser on another site, so
 * the browser sends its Wivy calls here and this forwards each one, once, to Wivy. It is not an open proxy:
 *
 *  - `POST /api/wivy/v1/generations`             → `POST {WIVY}/generations` (one-step generation, with its
 *                                                   `Idempotency-Key`)
 *  - `GET  /api/wivy/v1/generations/<id>`        → a generation's status
 *  - `GET  /api/wivy/v1/generations/<id>/result` → its outputs, once it succeeded
 *  - `GET  /api/wivy/v1/balance`                 → the key test
 *  - `GET  /api/wivy/media/<id>`                 → the generation's first output file: its result is read from Wivy
 *                                                   with the key, then the file is streamed from the signed url Wivy
 *                                                   gave, without the key
 *
 * Every other path, method or query is refused (404, 405 or 400) before anything leaves the server.
 *
 * The key arrives in the request's `Authorization` header and is used for that one upstream call: it is never stored,
 * cached or logged. There is no module state, nothing here writes to the console, and errors are answered with fixed
 * messages (never the caught error, never a header). Wivy's own status and body go back as they are, so the browser
 * shows its real errors (a bad key, no balance, a refused input), along with its `Retry-After`.
 */
import { BEARER, isJson, isTimeout, NO_STORE, readBody } from "./pass-through";
import {
  isWivyOutputUrl,
  WIVY_GENERATION_ID,
  WIVY_IDEMPOTENCY_KEY,
  WIVY_PROXY_API,
  WIVY_PROXY_MAX_BODY_BYTES,
  WIVY_PROXY_MEDIA,
  WIVY_UPSTREAM_API,
  wivyOutputUrls,
} from "@shared/wivy-proxy";

/** Wivy accepts a generation in seconds (HTTP 202); the browser gives up on it after 90. */
const API_TIMEOUT_MS = 100_000;
/** Until the file host starts answering; the bytes then stream for as long as the function may run. */
const MEDIA_HEADERS_TIMEOUT_MS = 60_000;
const MAX_REDIRECTS = 3;
/** `Retry-After` as seconds or an HTTP date: passed back only in one of those shapes. */
const RETRY_AFTER = /^(?:\d{1,6}|[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT)$/;

/** An error in Wivy's own shape (`{ error: { code, message } }`), so the browser reads it the same way. */
function fail(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return Response.json({ error: { code, message } }, { status, headers: { ...NO_STORE, ...headers } });
}

interface Target {
  target: string;
  /** The generation start: a JSON body and an `Idempotency-Key` are read and sent on. */
  submit: boolean;
}

function only(method: string, allowed: "GET" | "POST", url: URL, target: Target): Target | Response {
  if (method !== allowed) return fail(405, "METHOD_NOT_ALLOWED", `${method} is not allowed here`, { Allow: allowed });
  if (url.search) return fail(400, "INVALID_QUERY", "This call takes no query");
  return target;
}

/** The Wivy call a request stands for, or the refusal: only the four calls the app makes pass. */
export function wivyTarget(method: string, url: URL): Target | Response {
  const notFound = (): Response => fail(404, "NOT_FOUND", "Not a Wivy call this server passes on");
  if (!url.pathname.startsWith(`${WIVY_PROXY_API}/`)) return notFound();
  const parts = url.pathname.slice(WIVY_PROXY_API.length + 1).split("/");
  if (parts.length === 1 && parts[0] === "balance") return only(method, "GET", url, { target: `${WIVY_UPSTREAM_API}/balance`, submit: false });
  if (parts[0] !== "generations") return notFound();
  if (parts.length === 1) return only(method, "POST", url, { target: `${WIVY_UPSTREAM_API}/generations`, submit: true });
  const id = parts[1] ?? "";
  if (parts.length > 3 || (parts.length === 3 && parts[2] !== "result")) return notFound();
  if (!WIVY_GENERATION_ID.test(id)) return fail(400, "INVALID_GENERATION_ID", "Not a Wivy generation id");
  return only(method, "GET", url, { target: `${WIVY_UPSTREAM_API}/generations/${id}${parts.length === 3 ? "/result" : ""}`, submit: false });
}

/** The headers Wivy's answer goes back with: its type, and its `Retry-After` (429, a result not ready yet). */
function answerHeaders(upstream: Response): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": upstream.headers.get("content-type") ?? "application/json", ...NO_STORE };
  const retry = upstream.headers.get("retry-after")?.trim();
  if (retry && RETRY_AFTER.test(retry)) headers["Retry-After"] = retry;
  return headers;
}

/** One call to Wivy's API with the caller's key; a redirect is not followed. */
async function callWivy(req: Request, target: string, auth: string, init: { method: string; headers?: Record<string, string>; body?: Uint8Array<ArrayBuffer> }): Promise<Response> {
  return fetch(target, {
    method: init.method,
    headers: { Authorization: auth, ...init.headers },
    body: init.body,
    cache: "no-store",
    redirect: "manual",
    signal: AbortSignal.any([req.signal, AbortSignal.timeout(API_TIMEOUT_MS)]),
  });
}

/** One Wivy call, with the caller's key, answered with Wivy's own status and body. */
async function forwardToWivy(req: Request): Promise<Response> {
  const route = wivyTarget(req.method, new URL(req.url));
  if (route instanceof Response) return route;
  const auth = req.headers.get("authorization");
  if (!auth || !BEARER.test(auth)) return fail(401, "INVALID_API_KEY", "No Wivy key was sent (Authorization: Bearer <Wivy workspace API key>)");
  let headers: Record<string, string> = {};
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (route.submit) {
    const idempotency = req.headers.get("idempotency-key") ?? "";
    if (!WIVY_IDEMPOTENCY_KEY.test(idempotency)) return fail(400, "IDEMPOTENCY_KEY_REQUIRED", "Send one UUID as Idempotency-Key with each generation");
    if (!isJson(req.headers.get("content-type"))) return fail(415, "UNSUPPORTED_MEDIA_TYPE", "Send the generation as application/json");
    const read = await readBody(req, WIVY_PROXY_MAX_BODY_BYTES);
    if (!read) return fail(413, "REQUEST_TOO_LARGE", `Too large for the Wivy pass-through: requests go up to ${WIVY_PROXY_MAX_BODY_BYTES / 1024} KB`);
    headers = { "Content-Type": "application/json", "Idempotency-Key": idempotency };
    body = read;
  }
  try {
    const upstream = await callWivy(req, route.target, auth, { method: req.method, headers, body });
    if (upstream.status >= 300 && upstream.status < 400) {
      await upstream.body?.cancel();
      return fail(502, "UPSTREAM_REDIRECT", "Wivy answered with a redirect, which the server does not follow");
    }
    return new Response(upstream.body, { status: upstream.status, headers: answerHeaders(upstream) });
  } catch (err) {
    // The caught error is not passed on or logged: only which of two things happened.
    return isTimeout(err) ? fail(504, "UPSTREAM_TIMEOUT", "Wivy did not answer in time") : fail(502, "UPSTREAM_UNREACHABLE", "Could not reach Wivy");
  }
}

/** A redirect's `Location`, resolved against the url that sent it. */
function resolveRedirect(location: string | null, base: string): string | undefined {
  if (!location) return undefined;
  try {
    return new URL(location, base).toString();
  } catch {
    return undefined;
  }
}

/**
 * A finished generation's first output: its result read from Wivy with the key (a refusal or "not ready" comes back as
 * Wivy wrote it), then the file streamed from the url Wivy gave, without the key. That url, and every redirect, must
 * pass `isWivyOutputUrl`. Nothing is kept.
 */
async function streamMedia(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const id = url.pathname.slice(WIVY_PROXY_MEDIA.length + 1);
  if (id.includes("/")) return fail(404, "NOT_FOUND", "Not a Wivy call this server passes on");
  if (!WIVY_GENERATION_ID.test(id)) return fail(400, "INVALID_GENERATION_ID", "Not a Wivy generation id");
  if (req.method !== "GET") return fail(405, "METHOD_NOT_ALLOWED", `${req.method} is not allowed here`, { Allow: "GET" });
  if (url.search) return fail(400, "INVALID_QUERY", "This call takes no query");
  const auth = req.headers.get("authorization");
  if (!auth || !BEARER.test(auth)) return fail(401, "INVALID_API_KEY", "No Wivy key was sent (Authorization: Bearer <Wivy workspace API key>)");

  let file: string | undefined;
  try {
    const result = await callWivy(req, `${WIVY_UPSTREAM_API}/generations/${id}/result`, auth, { method: "GET" });
    if (result.status >= 300 && result.status < 400) {
      await result.body?.cancel();
      return fail(502, "UPSTREAM_REDIRECT", "Wivy answered with a redirect, which the server does not follow");
    }
    if (!result.ok) return new Response(result.body, { status: result.status, headers: answerHeaders(result) });
    const body = (await result.json().catch(() => undefined)) as { data?: { outputs?: unknown; pending?: unknown } } | undefined;
    if (body?.data?.pending === true) return fail(409, "RESULT_PENDING", "Wivy has not stored the output yet", { "Retry-After": "5" });
    file = wivyOutputUrls(body?.data?.outputs)[0];
  } catch (err) {
    return isTimeout(err) ? fail(504, "UPSTREAM_TIMEOUT", "Wivy did not answer in time") : fail(502, "UPSTREAM_UNREACHABLE", "Could not reach Wivy");
  }
  if (!file) return fail(502, "NO_OUTPUT", "Wivy's result has no output file");
  if (!isWivyOutputUrl(file)) return fail(502, "OUTPUT_HOST_NOT_ALLOWED", "Wivy's output is not on a public https host this server fetches");

  const headersTimeout = new AbortController();
  const timer = setTimeout(() => headersTimeout.abort(new DOMException("File host timed out", "TimeoutError")), MEDIA_HEADERS_TIMEOUT_MS);
  const signal = AbortSignal.any([req.signal, headersTimeout.signal]);
  let upstream: Response | undefined;
  try {
    let target = file;
    for (let hops = 0; ; hops++) {
      upstream = await fetch(target, { cache: "no-store", redirect: "manual", signal });
      if (upstream.status < 300 || upstream.status >= 400) break;
      await upstream.body?.cancel();
      const next = resolveRedirect(upstream.headers.get("location"), target);
      if (!next || !isWivyOutputUrl(next) || hops >= MAX_REDIRECTS) return fail(502, "REDIRECT_NOT_ALLOWED", "Wivy's file host redirected somewhere this server does not fetch");
      target = next;
    }
  } catch (err) {
    return isTimeout(err) || isTimeout(signal.reason) ? fail(504, "UPSTREAM_TIMEOUT", "Wivy's file host did not answer in time") : fail(502, "UPSTREAM_UNREACHABLE", "Could not reach Wivy's file host");
  } finally {
    clearTimeout(timer);
  }
  if (!upstream.ok) {
    await upstream.body?.cancel();
    return fail(upstream.status >= 500 ? 502 : upstream.status, "FILE_HOST_ERROR", `Wivy's file host answered HTTP ${upstream.status}`);
  }
  // Served from this origin, so the bytes are only ever a video or an image to download, never a page.
  const type = upstream.headers.get("content-type") ?? "";
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": /^(?:video|image)\/[\w.+-]+$/i.test(type) ? type : "application/octet-stream",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      ...NO_STORE,
    },
  });
}

/** Every request under `/api/wivy/`. Nothing in here throws: an unexpected failure is a bare 500, unlogged. */
export async function handleWivyProxy(req: Request): Promise<Response> {
  try {
    const path = new URL(req.url).pathname;
    if (path.startsWith(`${WIVY_PROXY_MEDIA}/`)) return await streamMedia(req);
    return await forwardToWivy(req);
  } catch {
    return fail(500, "PROXY_ERROR", "The Wivy pass-through failed");
  }
}
