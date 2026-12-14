/**
 * Thin Wivy client for the browser (`Authorization: Bearer <Wivy workspace API key>`). Like ByteDance and Replicate,
 * Wivy is not called from the browser: its API answers no other site (docs/WIVY.md), so each call goes to this site's
 * own pass-through (`/api/wivy/…`, `src/server/wivy-proxy.ts`), which forwards it once to Wivy with the key and keeps
 * nothing. Errors are Wivy's own HTTP statuses with `{ error: { code, message, requestId } }`. Wivy's one-step
 * generation (https://wivy.ai/docs/generations):
 *
 *  - `POST /api/wivy/v1/generations` `{ model, mode, input }` + `Idempotency-Key` → HTTP 202, `data.id`.
 *  - `GET  /api/wivy/v1/generations/<id>` → `data.status`: `preparing`, `queued`, `running`, then `succeeded`, or
 *    `failed` / `review` with `data.error`.
 *  - `GET  /api/wivy/v1/generations/<id>/result` → `data.outputs` (signed file urls) once it succeeded; `RESULT_PENDING`
 *    or `data.pending` while they are being stored.
 *  - `GET  /api/wivy/v1/balance` → the key test (nothing is charged; its figures are not read, see `testKey`).
 *  - `GET  /api/wivy/media/<id>` → the first output file, which the server fetches from Wivy's file host: that host
 *    is not documented, so the browser cannot be allowed to reach it.
 *
 * Runs go to Wivy as text only: its media fields take Wivy asset ids or public https urls, and the app's images are
 * data URLs, so frames and references are refused before anything is sent (`wivy-payloads.ts`).
 */
import { WIVY_GENERATION_ID, WIVY_PROXY_API, WIVY_PROXY_MAX_BODY_BYTES, WIVY_PROXY_MEDIA, wivyOutputUrls } from "@shared/wivy-proxy";
import { ApiClientError, OFFLINE_MESSAGE } from "./errors";
import { abortedError, anySignal } from "./openrouter";

/** Wivy's API, as the browser reaches it: through the pass-through on this origin. */
export const WIVY_API = WIVY_PROXY_API;
/** Stands in for this origin when checking a url; only the path and query are ever fetched. */
const SAME_ORIGIN = "https://higgsfree.invalid";

export const WIVY_KEY_REJECTED = "Wivy rejected the API key";
/** Nothing answered: the browser is offline, or this site's server is down. */
export const WIVY_UNREACHABLE = "Could not reach this site's server, which passes Wivy calls on: check your connection";
/** What a copy of the app with no pass-through answers (a static export of it, or a host that only serves files). */
export const WIVY_NO_SERVER = "This copy of higgsfree has no server to pass Wivy calls on (Wivy refuses calls from a browser), so Wivy can't run here";

/** Thrown when a url to call is not the pass-through on this origin; the key never goes there. */
export class WivyOriginError extends ApiClientError {
  constructor(where: string) {
    super(502, `Refusing to send the Wivy key to ${where}`);
    this.name = "WivyOriginError";
  }
}

/**
 * Wivy made the generation but its file cannot be read from here (no output in the result, or one on a host the
 * server does not fetch). It ends the job: retrying would not move the file. The run stays in Wivy's dashboard.
 */
export class WivyDownloadBlockedError extends ApiClientError {
  constructor(id: string, why: string) {
    super(502, `Wivy made generation ${id}, but higgsfree can't download it (${why}). It is in your Wivy dashboard.`);
    this.name = "WivyDownloadBlockedError";
  }
}

/** An error Wivy answered, with its `code` (`RESULT_PENDING`, `GENERATION_FAILED`, `INVALID_API_KEY`…). */
export class WivyApiError extends ApiClientError {
  readonly code?: string;
  constructor(status: number, message: string, code: string | undefined, body: unknown) {
    super(status, message, body);
    this.name = "WivyApiError";
    if (code) this.code = code;
  }
}

/** The pass-through path `url` stands for; anything off this origin or outside `/api/wivy/` throws. */
export function assertWivyOrigin(url: string): string {
  const u = new URL(url, SAME_ORIGIN);
  const ours = u.pathname.startsWith(`${WIVY_API}/`) || u.pathname.startsWith(`${WIVY_PROXY_MEDIA}/`);
  if (u.origin !== SAME_ORIGIN || !ours) throw new WivyOriginError(u.origin === SAME_ORIGIN ? u.pathname : u.host);
  return u.pathname + u.search;
}

/** A failed fetch as an `ApiClientError` that names Wivy: unreachable, timed out or cancelled. */
function wivyAbortedError(signal: AbortSignal, err: unknown, unreachable = WIVY_UNREACHABLE): ApiClientError {
  const e = abortedError(signal, err);
  if (e.status === 0) return new ApiClientError(0, unreachable, e.provider);
  if (e.status === 504) return new ApiClientError(504, "Wivy request timed out");
  return e;
}

/** Wivy's `{ error: { code, message, requestId } }` (or the pass-through's): the code, and one line to show. */
export function wivyError(body: unknown): { code?: string; message?: string } {
  const error = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  if (!error || typeof error !== "object") return {};
  const { code, message, requestId } = error as { code?: unknown; message?: unknown; requestId?: unknown };
  const out: { code?: string; message?: string } = {};
  if (typeof code === "string" && code) out.code = code;
  // The request id is what Wivy's support asks for.
  if (typeof message === "string" && message) out.message = `${message.slice(0, 500)}${typeof requestId === "string" && requestId ? ` (Wivy request ${requestId.slice(0, 64)})` : ""}`;
  return out;
}

/** The response's JSON, or undefined when it is empty or not JSON (a host's own error page). */
async function readJson(res: Response): Promise<unknown> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

/** A Wivy error answer as the app's error. */
function answerError(res: Response, body: unknown): ApiClientError {
  const { code, message } = wivyError(body);
  if (res.status === 401) return new WivyApiError(401, WIVY_KEY_REJECTED, code, body);
  // No JSON error at all: the page a host without the pass-through answers with.
  if (!code && !message && (res.status === 404 || res.status === 405)) return new ApiClientError(501, WIVY_NO_SERVER);
  if (res.status === 403) return new WivyApiError(403, `Wivy refused the key: it needs the requests:write and requests:read scopes on this workspace${message ? ` (${message})` : ""}`, code, body);
  if (res.status === 402) return new WivyApiError(402, `Not enough Wivy balance: ${message ?? "add funds in the Wivy dashboard"}`, code, body);
  // 422: Wivy refused the input (a field or value the model does not take).
  return new WivyApiError(res.status === 422 ? 400 : res.status, message ?? `Wivy returned HTTP ${res.status}`, code, body);
}

async function request<T>(url: string, opts: { key: string; method?: "GET" | "POST"; body?: string; headers?: Record<string, string>; timeoutMs?: number; signal?: AbortSignal }): Promise<T> {
  const target = assertWivyOrigin(url);
  const signal = anySignal([AbortSignal.timeout(opts.timeoutMs ?? 60_000), opts.signal]);
  let res: Response;
  let body: unknown;
  try {
    res = await fetch(target, {
      method: opts.method ?? "GET",
      headers: { Authorization: `Bearer ${opts.key}`, ...(opts.body === undefined ? {} : { "Content-Type": "application/json" }), ...opts.headers },
      body: opts.body,
      cache: "no-store",
      signal,
    });
    body = await readJson(res);
  } catch (err) {
    throw wivyAbortedError(signal, err);
  }
  if (!res.ok) throw answerError(res, body);
  if (body === undefined) throw new ApiClientError(502, "Wivy returned a non-JSON response");
  return body as T;
}

// ---------- generations ----------

/** What `POST /generations` takes: Wivy's model id, the mode, and the input its runtime schema describes. */
export interface WivyGenerationBody {
  model: string;
  mode: string;
  input: Record<string, unknown>;
}

/** Statuses worth asking about again (a lost answer); a 4xx is Wivy's decision and stands. */
const RETRY_SUBMIT = new Set([0, 502, 503, 504]);

/**
 * Start a one-step generation; resolves with its id. One `Idempotency-Key` per call: when the answer is lost (no
 * connection, a gateway error), the same body goes again once with the same key, and Wivy answers with the same
 * generation rather than starting a second one (its docs). A new call is a new generation.
 */
export async function submit(key: string, body: WivyGenerationBody, signal?: AbortSignal): Promise<string> {
  const text = JSON.stringify(body);
  if (new TextEncoder().encode(text).byteLength > WIVY_PROXY_MAX_BODY_BYTES) throw new ApiClientError(413, `Too large for Wivy: the higgsfree server passes requests on up to ${WIVY_PROXY_MAX_BODY_BYTES / 1024} KB`);
  const headers = { "Idempotency-Key": crypto.randomUUID() };
  let res: { data?: { id?: unknown } } | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await request<{ data?: { id?: unknown } }>(`${WIVY_API}/generations`, { key, method: "POST", body: text, headers, timeoutMs: 90_000, signal });
      break;
    } catch (err) {
      if (attempt >= 1 || signal?.aborted || !(err instanceof ApiClientError) || !RETRY_SUBMIT.has(err.status)) throw err;
    }
  }
  const id = res?.data?.id;
  if (typeof id !== "string" || !id) throw new ApiClientError(502, "Wivy did not return a generation id", res);
  return id;
}

/** Where a generation is polled (stored as the record's polling url): the pass-through's path, on this origin. */
export function taskUrl(id: string): string {
  // The pass-through only polls ids of a safe shape, so nothing in one can reach another path.
  if (!WIVY_GENERATION_ID.test(id)) throw new ApiClientError(502, `Wivy returned a generation id the app does not recognise: ${id.slice(0, 80)}`);
  return `${WIVY_API}/generations/${id}`;
}

/** Where a finished generation's file is read: the pass-through's media path, on this origin. */
export function mediaUrl(id: string): string {
  if (!WIVY_GENERATION_ID.test(id)) throw new ApiClientError(502, `Not a Wivy generation id: ${id.slice(0, 80)}`);
  return `${WIVY_PROXY_MEDIA}/${id}`;
}

export interface WivyGeneration {
  /** `preparing`, `queued`, `running`, `succeeded`, `failed`, `review`; `storing` while the outputs are not ready yet. */
  status: string;
  /** Where the browser reads the result (the pass-through's media path), once `succeeded`. */
  urls: string[];
  /** Why it failed, written to show as is. */
  error?: string;
}

/** A generation's `error`: Wivy's docs name it without showing its shape, so a string or `{ message }` is read. */
function generationError(error: unknown): string | undefined {
  if (typeof error === "string" && error) return error.slice(0, 500);
  if (error && typeof error === "object") {
    const { message, code } = error as { message?: unknown; code?: unknown };
    if (typeof message === "string" && message) return message.slice(0, 500);
    if (typeof code === "string" && code) return code.slice(0, 120);
  }
  return undefined;
}

/**
 * A generation's state. Once Wivy says `succeeded`, its result is read too: the run is done only when the result
 * lists an output (`RESULT_PENDING` or `pending` keep it polling, as `storing`).
 */
export async function generation(key: string, url: string, signal?: AbortSignal): Promise<WivyGeneration> {
  const path = assertWivyOrigin(url);
  const id = path.slice(`${WIVY_API}/generations/`.length);
  if (!path.startsWith(`${WIVY_API}/generations/`) || !WIVY_GENERATION_ID.test(id)) throw new WivyOriginError(path);
  const res = await request<{ data?: { status?: unknown; error?: unknown } }>(path, { key, timeoutMs: 30_000, signal });
  const status = String(res?.data?.status ?? "preparing").toLowerCase();
  if (status === "failed") return { status, urls: [], error: generationError(res.data?.error) ?? "Wivy reported the generation failed" };
  // Wivy's docs: inspect it, do not resubmit. Assumed to stay put, so the run ends here with the id to look it up by.
  if (status === "review") {
    const why = generationError(res.data?.error);
    return { status, urls: [], error: `Wivy put generation ${id} under review${why ? `: ${why}` : ""}. It is not resubmitted; check it in your Wivy dashboard.` };
  }
  if (status !== "succeeded") return { status, urls: [] };

  let result: { data?: { outputs?: unknown; pending?: unknown } };
  try {
    result = await request<{ data?: { outputs?: unknown; pending?: unknown } }>(`${path}/result`, { key, timeoutMs: 30_000, signal });
  } catch (err) {
    if (err instanceof WivyApiError && err.code === "RESULT_PENDING") return { status: "storing", urls: [] };
    if (err instanceof WivyApiError && err.code === "GENERATION_FAILED") return { status: "failed", urls: [], error: err.error };
    throw err;
  }
  if (result?.data?.pending === true) return { status: "storing", urls: [] };
  return { status, urls: wivyOutputUrls(result?.data?.outputs).length ? [mediaUrl(id)] : [] };
}

/** Pass-through refusals that mean the file will never come from here. */
const MEDIA_BLOCKED = new Set(["NO_OUTPUT", "OUTPUT_HOST_NOT_ALLOWED", "REDIRECT_NOT_ALLOWED", "GENERATION_FAILED"]);

/**
 * Download a finished generation's file through the pass-through (`mediaUrl`), with the key: the server reads the
 * result from Wivy and streams the file from Wivy's signed url, so the browser never needs Wivy's file host.
 */
export async function download(url: string, signal?: AbortSignal, key?: string, timeoutMs = 10 * 60_000): Promise<Blob> {
  const path = assertWivyOrigin(url);
  if (!path.startsWith(`${WIVY_PROXY_MEDIA}/`)) throw new WivyOriginError(path);
  if (!key) throw new ApiClientError(401, "No Wivy key to download the result with");
  const s = anySignal([AbortSignal.timeout(timeoutMs), signal]);
  let res: Response;
  try {
    res = await fetch(path, { headers: { Authorization: `Bearer ${key}` }, cache: "no-store", signal: s });
  } catch (err) {
    const e = wivyAbortedError(s, err, OFFLINE_MESSAGE.replace("OpenRouter", "this site's server, which reads Wivy's files"));
    throw e.status === 504 ? new ApiClientError(504, "Wivy file download timed out") : e;
  }
  if (!res.ok) {
    const body = await readJson(res).catch(() => undefined);
    const { code, message } = wivyError(body);
    if (code && MEDIA_BLOCKED.has(code)) throw new WivyDownloadBlockedError(path.slice(WIVY_PROXY_MEDIA.length + 1), message ?? code);
    throw answerError(res, body);
  }
  return res.blob();
}

// ---------- account ----------

/**
 * Resolves when Wivy accepts the key: it reads the workspace's balance, which costs nothing. A 403 still means the
 * key is real (Wivy knew it; it only lacks `usage:read`). The balance's figures are not read: Wivy's docs say it holds
 * the available and held USD amounts as decimal strings without naming the fields, so no figure is guessed.
 */
export async function testKey(key: string): Promise<void> {
  try {
    await request<unknown>(`${WIVY_API}/balance`, { key, timeoutMs: 15_000 });
  } catch (err) {
    if (err instanceof WivyApiError && err.status === 403) return;
    throw err;
  }
}
