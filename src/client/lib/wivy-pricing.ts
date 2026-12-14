/**
 * Cost estimates for runs on Wivy, from the API rates Wivy publishes (`WIVY_MODELS`: USD per second, by mode and
 * resolution). A request is priced by building the payload it would send, so the estimate follows the same mode,
 * resolution and duration as the run. `undefined` when Wivy would refuse the request, or when Wivy publishes no rate
 * for it (720p on Seedance 2.5): an unpriced route never wins a run over a priced one (`routeQuotes`). Wivy's docs do
 * not name the fields that say what a run cost, so nothing is recorded on the run itself.
 */
import type { VideoModel } from "@shared/types";
import type { KieVideoEstimate } from "./kie-pricing";
import { buildWivyVideoPayload, type WivyVideoPayload } from "./wivy-payloads";

/** The payload Wivy would get for `req` (placeholder media); throws when Wivy would refuse it. */
export function wivyVideoPayloadFor(model: VideoModel, req: KieVideoEstimate): WivyVideoPayload {
  return buildWivyVideoPayload(
    model,
    // A prompt is required; while the composer has not said what it is, the request is priced as if it had one.
    { ...req, prompt: req.prompt ?? "a" },
    {
      firstFrame: req.firstFrame ? "https://frame" : undefined,
      lastFrame: req.lastFrame ? "https://frame" : undefined,
      references: req.references ? ["https://ref"] : [],
      referenceVideos: req.referenceVideos ? ["https://video"] : [],
      referenceAudios: req.referenceAudios ? ["https://audio"] : [],
      sourceVideo: model.caps.videoEdit ? "https://video" : undefined,
    },
  );
}

/** Estimated USD for one clip of `req` on Wivy; undefined where Wivy publishes no rate. */
export function estimateWivyVideoCost(model: VideoModel, req: KieVideoEstimate): number | undefined {
  let payload: WivyVideoPayload;
  try {
    payload = wivyVideoPayloadFor(model, req);
  } catch {
    return undefined;
  }
  const { duration, resolution } = payload.params;
  const rate = resolution ? payload.info.usdPerSecond[payload.body.mode]?.[resolution] : undefined;
  return rate === undefined ? undefined : rate * duration;
}
