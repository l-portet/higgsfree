/**
 * What the Wivy pass-through lets through. Wivy's API answers no other site: its preflights carry no
 * `Access-Control-Allow-Origin`, from any origin (probed 14 Dec 2026, docs/WIVY.md), and its docs say to keep
 * workspace keys out of browser code. So, like ByteDance and Replicate, the browser calls these same-origin routes
 * with the key it keeps in localStorage; `src/server/wivy-proxy.ts` forwards each call once and stores nothing.
 * Shared by that server code and the browser client (`src/client/lib/wivy.ts`), so both agree on what may pass.
 */

/** Wivy's API (https://wivy.ai/docs, "API base URL"): the one host the key goes to. */
export const WIVY_UPSTREAM_API = "https://wivy.ai/api/v1";

/** Where the browser sends Wivy calls: `${WIVY_PROXY_API}/generations`, `/generations/<id>`, `/generations/<id>/result`, `/balance`. */
export const WIVY_PROXY_API = "/api/wivy/v1";

/**
 * Where the browser reads a finished generation's file: `GET ${WIVY_PROXY_MEDIA}/<id>` with the key. The server reads
 * the generation's result from Wivy with it, then streams the first output from the signed url Wivy gave, without
 * the key. The browser never fetches a Wivy file itself: the file host is not in Wivy's docs, so it cannot be
 * allowlisted in the page's CSP, nor its CORS checked.
 */
export const WIVY_PROXY_MEDIA = "/api/wivy/media";

/**
 * A generation id as it may appear in a path. Wivy's docs do not show the format (the request ids they show are
 * UUIDs), so this takes any id of letters, digits, `-` and `_`: nothing in one can change the upstream path.
 */
export const WIVY_GENERATION_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$/;

/** The `Idempotency-Key` a generation is started with: one UUID per intended generation (Wivy's docs). */
export const WIVY_IDEMPOTENCY_KEY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The largest request the server passes on. Runs go to Wivy as text only from here (a prompt and a few settings),
 * so this is far more than one needs and far under Vercel's 4.5 MB limit.
 */
export const WIVY_PROXY_MAX_BODY_BYTES = 256 * 1024;

/**
 * Whether the server may fetch a result url Wivy returned: https on the default port, no credentials, and a public
 * host name (no IP literal, no `localhost`, no single-label or local-only name). Wivy does not document its file
 * host, so this cannot be an allowlist; the url only ever comes from Wivy's own answer to the key's owner, and this
 * is the guard on top.
 */
export function isWivyOutputUrl(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.port !== "" || u.username !== "" || u.password !== "" || u.hash !== "") return false;
  const host = u.hostname.toLowerCase();
  // The URL parser writes every IPv4 form (`0x7f.1`, `2130706433`) as dotted decimal, and IPv6 in brackets.
  if (host.startsWith("[") || /^[0-9.]+$/.test(host)) return false;
  if (!host.includes(".") || host.endsWith(".")) return false;
  return !/(?:^|\.)(?:localhost|local|internal|home\.arpa|lan)$/.test(host);
}

/**
 * The file urls in a result's `data.outputs`. Wivy's docs name that field ("signed media URLs") without showing one
 * item, so this takes either shape an item can reasonably have: the url itself, or an object whose `url` is one
 * (else the first https string among its values). Assumed, not documented: see docs/WIVY.md.
 */
export function wivyOutputUrls(outputs: unknown): string[] {
  const isHttps = (v: unknown): v is string => typeof v === "string" && /^https:\/\//i.test(v);
  const items = Array.isArray(outputs) ? outputs : outputs === undefined || outputs === null ? [] : [outputs];
  const out: string[] = [];
  for (const item of items) {
    if (isHttps(item)) out.push(item);
    else if (item && typeof item === "object") {
      const { url } = item as { url?: unknown };
      const found = isHttps(url) ? url : Object.values(item).find(isHttps);
      if (found) out.push(found);
    }
  }
  return out;
}
