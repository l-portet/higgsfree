import { LIVE_IMAGE_ENDPOINT, LIVE_VIDEO_ENDPOINT, OPENROUTER_BASE, parseImageSpec, parseVideoSpec, type LiveImageSpec, type LiveVideoSpec } from "@/lib/openrouter";

/** OpenRouter's catalogs, as the build read them; a side is undefined when it couldn't be read. */
export interface LiveCatalog {
  video?: LiveVideoSpec[];
  image?: LiveImageSpec[];
}

/** One public OpenRouter catalog (no key needed), or undefined when it can't be read: the build doesn't fail on it. */
async function read<T>(endpoint: string, parse: (r: Record<string, unknown>) => T): Promise<T[] | undefined> {
  try {
    const res = await fetch(`${OPENROUTER_BASE}${endpoint}`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) return undefined;
    const body = (await res.json()) as { data?: unknown };
    const rows = Array.isArray(body.data) ? body.data : [];
    const specs = rows.filter((r): r is Record<string, unknown> => typeof r === "object" && r !== null && typeof (r as { id?: unknown }).id === "string").map(parse);
    return specs.length > 0 ? specs : undefined;
  } catch {
    return undefined;
  }
}

let pending: Promise<LiveCatalog> | undefined;

/**
 * OpenRouter's video and image catalogs, read once per build (the pages that use them are static). Server-only: the
 * app reads the same two endpoints in the browser at startup.
 */
export function loadLiveCatalog(): Promise<LiveCatalog> {
  pending ??= (async () => {
    const [video, image] = await Promise.all([read(LIVE_VIDEO_ENDPOINT, parseVideoSpec), read(LIVE_IMAGE_ENDPOINT, parseImageSpec)]);
    return { video, image };
  })();
  return pending;
}
