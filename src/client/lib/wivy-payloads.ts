/**
 * Pure request builder for Wivy's one-step generation (`POST /api/v1/generations` `{ model, mode, input }`), from the
 * model's entry in `WIVY_MODELS`. Conservative on purpose: only the fields Wivy's public docs show are sent (the
 * runtime schema that lists every field needs a key), and only as text-to-video. A request Wivy cannot take from
 * here throws a 400, which also keeps a run off Wivy when another provider can take it (`video-cost.ts`):
 *
 *  - any image (frame or style reference): Wivy's media fields take its asset ids or public https urls, and the
 *    app's images are data URLs (the upload flow is not wired, docs/WIVY.md);
 *  - any video or audio input, for the same reason;
 *  - the sound turned off: Wivy's docs show no sound switch, so a run there plays whatever Wivy makes by default.
 */
import { snapDuration } from "@shared/models";
import type { VideoModel, VideoParams } from "@shared/types";
import { WIVY_MODELS, type WivyVideoInfo } from "@shared/wivy-models";
import { badRequest } from "./errors";
import type { KieVideoMedia, KieVideoParams } from "./kie-payloads";
import type { WivyGenerationBody } from "./wivy";

export interface WivyVideoPayload {
  body: WivyGenerationBody;
  info: WivyVideoInfo;
  params: VideoParams;
}

export function buildWivyVideoPayload(model: VideoModel, req: KieVideoParams, media: KieVideoMedia): WivyVideoPayload {
  const info = model.wivy ? WIVY_MODELS[model.wivy.model] : undefined;
  if (!model.wivy || !info || info.kind !== "video") throw badRequest(`${model.name} is not available on Wivy`);
  if (model.caps.upscale || model.caps.motionControl || model.caps.videoEdit || media.sourceVideo) throw badRequest(`${model.name} is not available on Wivy`);
  if (media.referenceVideos?.length || media.referenceAudios?.length) throw badRequest("Takes no reference video or audio");
  if (media.firstFrame || media.lastFrame) throw badRequest("Takes no frames from here (text to video only)");
  if (media.references?.length) throw badRequest("Takes no style references from here (text to video only)");
  if (req.audio === false) throw badRequest("Can't turn the sound off (Wivy's docs show no switch for it)");
  const prompt = req.prompt.trim();
  if (!prompt) throw badRequest("Needs a prompt");

  const params: VideoParams = { duration: snapDuration(model, req.duration) };
  if (params.duration < info.duration.min || params.duration > info.duration.max) throw badRequest(`Takes clips of ${info.duration.min}–${info.duration.max} s`);
  const input: Record<string, unknown> = { prompt, duration_seconds: params.duration };

  const resolution = req.resolution && model.resolutions.includes(req.resolution) ? req.resolution : model.defaultResolution;
  const spelled = resolution ? info.resolutions[resolution] : undefined;
  if (!resolution || !spelled) throw badRequest(`Takes no ${resolution ?? "default resolution"}`);
  input.resolution = spelled;
  params.resolution = resolution;

  if (req.aspectRatio) {
    if (!info.aspectRatios.includes(req.aspectRatio)) throw badRequest(`Takes no ${req.aspectRatio}`);
    input.aspect_ratio = req.aspectRatio;
    params.aspectRatio = req.aspectRatio;
  }
  // No sound field is sent and `params.audio` stays unset: what Wivy makes by default is not documented.
  return { body: { model: model.wivy.model, mode: info.textToVideo, input }, info, params };
}
