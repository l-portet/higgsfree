/**
 * The Wivy pass-through, beside ByteDance's and Replicate's. What may pass, and what is never kept, is in
 * `src/server/wivy-proxy.ts`. Node runtime (the default): a finished video streams through (`/api/wivy/media/<id>`),
 * which a function may do past Vercel's 4.5 MB response limit, for as long as `maxDuration` allows.
 */
import { handleWivyProxy } from "../../../../server/wivy-proxy";

/** Seconds: the most a Vercel Hobby function may run (a long clip still has to stream through). */
export const maxDuration = 300;

export const GET = handleWivyProxy;
export const POST = handleWivyProxy;
