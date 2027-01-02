# fal integration (verified rules)

fal ([fal.ai](https://fal.ai)) is the second provider, next to OpenRouter. It serves models OpenRouter
does not have (Kling 3.0 Motion Control, Gemini Omni Flash, Vidu, PixVerse and more) and a few that both
offer. The browser talks to fal directly, like it does to OpenRouter: the client is
`src/client/lib/fal.ts`, the request bodies are built in `src/client/lib/fal-payloads.ts`, the provider
choice lives in `src/client/lib/providers.ts` and `src/client/lib/engine/provider.ts`, and jobs share the
lifecycle in `src/client/lib/engine/` with OpenRouter's. Every fal endpoint below allows cross-origin
requests.

These rules are what the code does and what `src/client/__tests__/fal.integration.test.ts` and
`src/client/lib/__tests__/fal.test.ts` check against a mocked fal (`src/client/__tests__/mock-openrouter.ts`).
No fal route is marked `verified` yet ([MODELS.md](MODELS.md#fal-models)). Keep this page exact: if fal
turns out to behave differently, fix the code and this page in the same PR.

## Which provider runs a model

- A model is on OpenRouter unless it is `offOpenRouter`, on fal when it has a `fal` route, on kie.ai with a
  `kie` route, on APIMart with an `apimart` route, on Revana with a `revana` route, on ByteDance (BytePlus
  ModelArk, videos only) with a `bytedance` route, on Replicate with a `replicate` route and on Wivy (videos only)
  with a `wivy` route (`modelProviders`, in that order). Every model is listed in the picker
  whichever keys are set.
- Only providers with a stored key that can take the request count (a provider refuses what its payload
  builder throws on: fal and style references without a reference endpoint, kie and a clip shorter than the model takes there,
  OpenRouter and a frame for a `framesOffOpenRouter` model (Muse Video 2, whose frames run on fal)…). None:
  the model cannot run. One: that one runs it. Several:
  - **Auto: the cheapest runs it**, images and videos alike (`routeQuotes` in `src/client/lib/video-cost.ts`,
    through `quoteVideo` and `quoteImage`, used by the composer for the price it shows and by the engine to
    route the run, so the two agree). Each provider is priced for the request as it stands: OpenRouter from
    the live catalog (its no-audio price when Sound is off), fal from `FAL_PRICES`, kie.ai from `KIE_PRICES`
    ([KIE.md](KIE.md)), APIMart from `APIMART_PRICES` ([APIMART.md](APIMART.md)), Revana from `REVANA_MODELS`
    ([REVANA.md](REVANA.md)), ByteDance from the tokens of the clip at `BYTEDANCE_VIDEO_MODELS`' rates
    ([BYTEDANCE.md](BYTEDANCE.md)), Replicate from `REPLICATE_MODELS` ([REPLICATE.md](REPLICATE.md)) and Wivy from the
    API rates it publishes in `WIVY_MODELS` ([WIVY.md](WIVY.md)), for the endpoint or model the inputs pick. A provider
    with no price for the request (a token-billed image, Wivy at 720p) is left out of the comparison whenever another
    one has a price, so it never wins over a priced one. Prices within half a cent are a tie,
    and a tie, or no price known at all (an edit before its video's length is), goes to the first in the catalog's
    order (OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance, Replicate, Wivy).
  - **A pick overrides it.** The price next to Generate is a menu (`ProviderPicker`): Auto, or any provider
    that offers the model. The pick goes out as `provider` on the request, and `pinQuote` applies it in the
    composer and the engine alike, only while that provider has a key and takes the request; otherwise Auto.
    It lasts until the page reloads. There is no setting for it.
- The provider is chosen when the job is submitted and saved on the record (`Generation.provider`).
  Polling, resume and the download use that provider and its key, re-read every tick, whatever the
  keys say later. A record made before fal support has no `provider` and counts as OpenRouter.
  Retry chooses again from the keys and the prices at that moment.
- No usable key: the submit is a 401 and nothing is created. The message is the composer notice
  (`providerNotice`), e.g. "Kling 3.0 Motion Control runs on fal. Add a fal key in Settings to use it.",
  "Vidu Q4 needs a fal or kie.ai key. Add one in Settings to use it." or "Krea 2 Large runs on OpenRouter.
  Add an OpenRouter key in Settings to use it.". With no key at
  all, a model OpenRouter serves gets "No OpenRouter key configured. Add one in Settings."

## Hosts and auth

| Host | Used for | Key |
|---|---|:-:|
| `https://fal.run` | `POST /<endpoint>`: run a job and get the result in the same request (images) | ✓ |
| `https://queue.fal.run` | `POST /<endpoint>`: queue a job, then its status and result urls (videos) | ✓ |
| `https://rest.fal.ai` | `POST /storage/upload/initiate` (uploads) | ✓ |
| `https://api.fal.ai` | `GET /v1/models/pricing` (key test) | ✓ |
| the urls fal returns for files | output downloads and the presigned upload `PUT` | – |

Keyed calls send `Authorization: Key <fal key>` and `Content-Type: application/json`, nothing else. The
hosts are fixed in `fal.ts`; there is no build-time setting for them.

The key goes to those four hosts only. Every keyed url, including the `status_url` fal hands back and
the result url derived from it, must be `https:` on one of them; anything else is refused before the
request is made (`assertFalOrigin` throws `FalOriginError`, "Refusing to send the fal key to <host>"),
which ends a video job for good. File urls (outputs, the upload target) are fetched without the key and
only checked for `https:`.

## Errors

Every failure is an `ApiClientError` (`src/client/lib/errors.ts`) with fal's body kept in `provider`.

- 401 or 403 becomes a 401, "fal rejected the API key" (the key test says "Invalid fal key").
- Any other non-2xx keeps fal's status. The message is read from the body (`falMessage`): `detail` as a
  string, `detail` as a list of `{ loc, msg }` (each written `loc: msg` with `body` dropped from `loc`,
  joined with `; `, e.g. "prompt: too long"), then `message`, `error.message`, or `error` as a string.
  Without one: "fal returned HTTP <status>".
- Nothing answered (offline, CORS): status 0, "fal unreachable". A 2xx whose body is not a JSON object:
  502, "fal returned a non-JSON response".
- In a video job, a 400, 404 or 422, or a url off fal's hosts, ends the job. Everything else, 401 and
  403 included, is retried on the next tick: the key may have just been rotated. No fal key stored means
  wait.
- An image call is not retried: any error fails the record with fal's message verbatim.

Timeouts: 10 min for an image run, 90 s for a queue submit, 30 s per status poll, 60 s for a result,
30 s for an upload initiate, 10 min for the upload `PUT`, 10 min for a file download, 15 s for the key
test.

## Images

- `POST https://fal.run/<endpoint>` with the input as the JSON body. fal answers when the image is done:
  `{ images: [{ url, content_type }] }`. No `images[0].url` is a 502, "fal returned no image".
- The endpoint is the route's `edit` when reference images are attached, otherwise `textToImage`. A
  model without the one it needs is a 400 ("… on fal does not take reference images", "… needs at least
  one reference image").
- `images[0].url` is downloaded from fal's CDN **without the key**, then sniffed like every other image
  (PNG / JPEG / WebP, width and height from the header) and stored as `gen_<id>.<ext>`.
- fal reports no cost: the record has no `costUsd`.
- Batches (one call per image, in parallel), the 10 minute limit and the rule that an image call cannot
  be resumed are the same as OpenRouter's ([OPENROUTER.md](OPENROUTER.md#images)).

### Image fields (`buildFalImagePayload`)

The model's `fal` route (`FalImageRoute`) says how each option is spelled.

- `prompt`, then the route's fixed `extra` fields.
- References are data URLs built from the library right before the call: `image_urls: [...]`
  (`refs: "image_urls"`) or `image_url` with the first one only (`refs: "image_url"`).
- Aspect ratio, only when it is not `auto` and the model lists it:
  - `aspect: "aspect_ratio"` → `aspect_ratio: "16:9"`.
  - `aspect: "image_size"` → `image_size`: the model's own `imageSizes` value if it has one (MAI-Image-2.7:
    fal's `landscape_3_2` / `portrait_3_2` presets, since its custom sizes must be at least 768 px a side), else
    fal's preset (`1:1` `square_hd`, `4:3` `landscape_4_3`, `3:4`
    `portrait_4_3`, `16:9` `landscape_16_9`, `9:16` `portrait_16_9`), else an explicit
    `{ width, height }` of about one megapixel in multiples of 64 (`2:3` 832×1216, `3:2` 1216×832, `4:5`
    896×1152, `5:4` 1152×896, `21:9` 1536×640).
  - `scaledSize: true` (MiniMax H3 Image) → `image_size` is an explicit `{ width, height }` for the ratio
    at the requested size instead: about 1, 4 or 16 MP at 1K / 2K / 4K, sides in multiples of 64
    (`falScaledSize`). `auto` is 1:1 at that size without references; with references nothing is sent,
    so fal's `auto` keeps the first image's ratio (about 2K). Seedream 5.5 takes the same explicit sizes, and
    `autoSizes` gives its own value for `auto` at each size instead (`auto_1K` / `auto_2K`), with or without
    references. Qwen Image 3.5 takes them too, within its cap of 2048 × 2048 pixels (`maxPixels`): where the
    sides rounded to the nearest 64 go over it, both are rounded down instead (16:9 at 2K: 2688 × 1536, not 2752 × 1536).
  - No `aspect`: never sent.
- `resolution: "1K" | "2K" | "4K"` only when the route has `resolution: true`, the model has
  `supportsImageSize` and lists the size (Nano Banana Pro, Nano Banana 3, Nano Banana 2; Kling Image 4.0 at 2K / 4K, with
  fal's default 2K for a size it does not list). A route with `resolutions` sends fal's own spelling for the size
  instead (FLUX 3.1 Image: `1k` / `2k` / `4k`).

## Videos

- Submit: `POST https://queue.fal.run/<endpoint>` with the input as the JSON body →
  `{ request_id, status_url, response_url, … }`. A missing `request_id` or `status_url` is a 502. The
  record becomes `running` with `providerJobId = request_id` and `pollingUrl = status_url`.
- fal's status and result urls use only the app's owner/alias, not the full endpoint id: a job submitted
  to `fal-ai/kling-video/v3/pro/motion-control` is polled at
  `https://queue.fal.run/fal-ai/kling-video/requests/<id>/status`. The app uses the url fal returns and
  never builds one from the endpoint. The result url is the status url without `/status`
  (`responseUrlFor`); the submit's `response_url` is not stored.
- Poll `GET <status_url>` with the key every **6 s** from the tab holding the job's lock. `status` is
  upper-cased; a missing one counts as `IN_QUEUE`.
  - `IN_QUEUE`, `IN_PROGRESS`: keep polling.
  - `COMPLETED` with an `error`: fail with that text verbatim.
  - `COMPLETED`: `GET <result url>` with the key → `{ video: { url } }`. No url: "fal reported
    completion but returned no video url".
  - Anything else: keep polling (warned once in the console).
- Download `video.url` from the CDN **without the key**, read whole with `response.blob()`, typed
  `video/mp4`, width / height / duration read from the `moov` box, stored as `gen_<id>.mp4` in the same
  IndexedDB transaction that marks the record completed. A failed download is retried on the next tick
  unless it is permanent; a full storage quota fails the record.
- fal reports no cost: `costUsd` stays empty.
- The rest is OpenRouter's lifecycle ([OPENROUTER.md](OPENROUTER.md#videos)): the Web Lock taken before
  the record exists, the 45 minute timeout, the steward that adopts a video with a polling url after its
  tab closed (`engine/resume.ts`; for fal the polling url is the status url), and deletes that abort the
  run.

### Video fields (`buildFalVideoPayload`)

The model's `fal` route (`FalVideoRoute`) names the endpoints and spells the options. Only what was sent
is stored in the record's `params`.

- The endpoint is `imageToVideo` when a first or last frame is attached, otherwise `textToVideo`. A model
  without the one it needs is a 400 ("… on fal does not take a first frame", "… on fal needs a first
  frame"). A route with `firstLastFrameToVideo` (FLUX.3 Video Draft) sends a job with a last frame there
  instead; it needs the first frame too ("… on fal needs a first frame with the last frame"). A route with
  `referenceToVideo` (FLUX 3.1 Video, MAGI-2, Muse Video 2, Seedance 2.6) sends a job with references there.
- `prompt` (trimmed, sent even when empty), then the route's `extra` fields (MiniMax H3 Max:
  `prompt_expansion_mode: "balanced"`).
- `duration` is snapped to the catalog's values (`snapDuration`), then written as the route says:
  `"number"` → `5`, `"string"` → `"5"`, `"seconds"` → `"5s"`. No `duration` on the route: not sent.
- Frames are data URLs. The first frame goes in `imageField` (`image_url` by default, `start_image_url`
  for Kling 3.0 Pro and Standard, Kling 4.0 and 4.5, and HappyWan and Prime), the last frame in `end_image_url`, only with `endImage: true`
  (otherwise a 400). A last frame alone goes there too, without a first frame (Kling 4.5 takes either or both). On the `firstLastFrameToVideo` endpoint they are `start_image_url` and
  `end_image_url`. `endImageMaxSec` caps the clip with a last frame (10 s on Gemini Omni Flash 1.2): a
  longer one is a 400 before anything is created.
- `aspect_ratio`: `aspect: "always"` sends it with or without a frame, `aspect: "text"` only for
  text-to-video, no `aspect` never. `omitAspectRatioOnI2v` still drops it when a frame is attached.
- `resolution`: the requested one if the model lists it, else the model's default, mapped through
  `resolutions` (`480p` → `"480P"` on MiniMax H3 Max, `4K` → `"4k"` on Gemini Omni Flash and Seedance 2.6, `2K` → `"2k"` on PixVerse V7,
  `2K` / `4K` → `"1440p"` / `"2160p"` on LTX 2.3). No map, or a resolution the map does not list: not sent, except on a
  `refuseUnmapped` route, which refuses one it does not map (a 400) because another provider renders it: Kling 4.5's
  480p runs on kie.ai and APIMart, since fal's 480p is Draft Mode.
- Audio: only for a model with `caps.audio`, a route `audio` field and a value the user set, as
  `generate_audio`, `generate_audio_switch` (PixVerse) or `audio` (HappyWan and Prime). MiniMax H3 has audio but no field on fal, so
  the toggle is not sent there.
- Style references go to fal only on a route with `referenceToVideo` (FLUX 3.1 Video's
  `blackforestlabs/flux-3.1/reference-to-video`), as data URLs in `image_urls`, never with a frame ("Takes frames
  or style references, not both"). On any other route a run that has them is a 400 before anything is created ("… on
  fal does not take style references. Remove them, or add an OpenRouter key in Settings."; off OpenRouter,
  the model's other providers instead: "a kie.ai or APIMart key" for Kling 4.0 and
  Gemini Omni Flash 1.2). MAGI-2's route sends them to `sand-ai/magi-2/reference-to-video` under its own names
  (`referenceFields`: `reference_image_urls`), and Muse Video 2's to `meta/muse-video-2/reference-to-video`, as
  `reference_image_urls` too (its `reference_audio_urls` is not named, so fal gets no reference audio for it).
  Seedance 2.6's go to `bytedance/seedance-2.6/reference-to-video` as `image_urls`.
- Reference videos and audio go to fal only on a route whose `referenceFields` name them (MAGI-2:
  `reference_video_urls`, `reference_audio_urls`; Seedance 2.6: `video_urls`, `audio_urls`), on the same reference
  endpoint. They are uploaded to fal's storage
  first, like a motion-control video, and never go with a frame. A run with them goes to a provider that takes them
  (`mediaReferenceProviders`: fal there, kie.ai on a model with a `kie` route), or is a 400 naming it ("MAGI-2 takes
  reference videos and audio on fal only. Add a fal key in Settings, or remove them.").

### Motion control

Kling 3.0 Motion Control (Pro and Standard) copies the movement of a reference video onto a character
image. These models have `caps.motionControl: true` and only a `motionControl` endpoint.

- The character image (`inputs.firstFrame`) and the reference video (`inputs.motionVideo`) are required
  (a 400 otherwise); the prompt is optional. `orientation` (`VideoParams.orientation`) is `video` (the
  default: the character follows the video's orientation) or `image`.
- Input: `{ image_url: <character data URL>, video_url: <uploaded file url>, character_orientation }`,
  plus `prompt` when it is not empty after trimming. Duration, resolution and aspect ratio are not sent.
- fal's limits on the reference video: at least 3 s, at most 30 s with `video` and 10 s with `image`
  (`MOTION_VIDEO_LIMITS` in `engine/video.ts`). The app checks an MP4 or MOV against them before
  uploading, reading the length from its `moov` box, and refuses with a 400 ("The reference video is
  12 s. Kling 3.0 Motion Control takes up to 10 s when following the image. Switch to Follow video for
  up to 30 s."). A WebM, or a file whose length cannot be read, is left to fal.
- The clip is as long as the reference video. The record is created with `params.duration: 0`; when the
  clip lands, its duration is read from the MP4 header and stored, rounded to the second.
- The reference video is uploaded at every submit, right before the queue call, so a retry uploads it
  again.

### Video editing

Editors (`caps.videoEdit`, the `edit` endpoint) change a video from a prompt; see
[MODELS.md](MODELS.md#video-editing) for the list.

- The video (`inputs.sourceVideo`: an upload, or another record's output) and a non-empty prompt are
  required (a 400 otherwise). Frames, style references and a motion video are refused.
- Input: `{ prompt, video_url: <uploaded file url> }`, plus `resolution` when the route maps the
  requested one (or the model's default): `4K` → `"4k"` on Gemini Omni Flash, `480p` / `720p` on Grok
  Imagine, `720p` / `1080p` on Wan 2.7. Kling O3 Edit (the video's own resolution) and FLUX Video Edit
  (720p) send none. Duration, aspect ratio and audio are never sent.
- The model's limits on the video (`editSource`) are checked before uploading, reading the length from
  the MP4 / MOV `moov` box: "The video is 12 s. Wan 2.7 Edit takes up to 10 s.", "The video is 64 MB.
  FLUX Video Edit takes up to 50 MB.". Grok Imagine keeps the first 8 s of a longer video instead
  (`truncates`), so any length goes. A WebM, or a length that cannot be read, is left to fal.
- As with motion control, the record is created with `params.duration: 0` and gets the clip's length
  when it lands, and the video is uploaded again at every submit.

## Uploads

Only videos are uploaded: the motion-control reference video and the video to edit. Images (frames,
references) travel inline as data URLs in the request body.

1. The video is first stored in the library: `uploadVideo` (`src/client/lib/api.ts`) takes MP4, MOV and
   WebM up to 90 MB, sniffed with `video-meta.ts` (an `ftyp` box, brand `qt  ` for MOV; the EBML magic
   for WebM; the declared type is not trusted), and stores it as `up_<id>.mp4|mov|webm`.
2. At submit: `POST https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3` with the key and
   `{ content_type, file_name }` (the media id) → `{ upload_url, file_url }`. Either missing: 502.
3. `PUT <upload_url>` with the bytes and the `Content-Type`, **without the key** (a presigned url, which
   must be `https:`). A non-2xx is a 502, "fal upload failed (HTTP …)".
4. `file_url` goes in `video_url`. It is a public url: anyone who has it can fetch the video.

Uploads above 90 MB go through fal's multipart flow, which the app does not implement, so the library
refuses bigger videos and `fal.upload` refuses them again (413).

## Key test

`GET https://api.fal.ai/v1/models/pricing?endpoint_id=fal-ai/flux/schnell` with the key (15 s), the
cheapest authenticated call. A 2xx means fal accepted the key; 401 / 403 is "Invalid fal key".
**Test connection** in Settings › Keys tests the pasted key without saving it, or the saved one.

## Settings

- The fal key is stored in localStorage under `higgsfree.falKey`. It survives "Reset local
  settings" (`PROTECTED_STORAGE_KEYS`). The key is only ever shown masked (first 9 and last 4
  characters).
- Settings › Keys (the Settings dialog, `src/client/components/settings/ProvidersCard.tsx`): paste,
  Save, Test connection, Remove key, and "Run models both providers offer on" OpenRouter / fal, which
  can only be changed once both keys are saved.
- Generate never stays blocked by a missing key: it opens the key dialog for the provider the model
  needs (`useKeyGate`), which tests the key, saves it and starts the generation ("Save and generate").

## Catalog

- fal-only models are curated in `src/shared/models.ts` (`offOpenRouter: true`, ids `fal/<name>`) and never
  looked up in OpenRouter's catalogs: `src/client/lib/catalog.ts` keeps them whatever OpenRouter lists.
- A curated video model with a `fal` route (or a kie.ai, APIMart or Revana one) that OpenRouter stops listing
  stays, marked `offOpenRouter`. One with no other route leaves the picker, as before.
- Image models are not re-marked: a curated image model OpenRouter stops listing stays as it is.
- The app reads no catalog from fal. fal-only models use their curated options; a model both offer takes
  OpenRouter's live options, mapped through its fal route.

## Cost estimates

The composer estimates a run on fal from fal's list prices, not the catalog's (those are OpenRouter's).

- `FAL_PRICES` (`src/shared/fal-prices.ts`) has a price for every endpoint a route names, read from the
  endpoint's page (`fal.ai/models/<endpoint>/llms.txt`) on 15 Oct 2026 (PixVerse 6 Max's on 12 Nov); a test checks it covers every
  endpoint, size and resolution the catalog offers. The exceptions are GPT Image 2.6 Flare and Sunburst: their
  pages (5 Nov 2026) give token rates only, with no per-size figure, so they have no estimate on fal and the
  test lists their four endpoints as unpriced. MiniMax H3 Image's two endpoints are the same (11 Nov 2026: $2.30 /
  $1.50 / $3.80 per 1M input text / input image / output image tokens), and so are MAI-Image-2.7's (18 Nov 2026: $5 /
  $8 / $34; the page's one figure, $0.034816 for a 1024 × 1024 output before input tokens, is not a per-size price),
  and so are Nano Banana 3's (9 Dec 2026: $1.764 / $8.823 / $35.294 per 1M input / output text and thinking / output
  image tokens, no per-image figure).
  Seedream 5.5's were read on 13 Nov 2026, FLUX 3.1 Image's on 4 Dec 2026 (by `resolution` only: $0.03 / $0.06 / $0.28
  at 1K / 2K / 4K, whatever the ratio or the number of references), Muse Image 2's on 17 Dec 2026 ($0.01 a generated
  image on `meta/muse-image-2` and `…/edit`, whatever the ratio or the number of references), Qwen Image 3.5's on 31 Dec
  2026 ($0.012 a generated image up to 2,250,000 px and $0.024 above it on `alibaba/qwen-image-3.5/text-to-image` and
  `…/edit`, plus $0.008 for each input image on the edit; every 1K size the app sends is under 2.25 MP, every 2K one
  above it), HappyWan's on 8 Dec 2026 ($0.05 / $0.10 / $0.20 a
  second at 480p / 720p / 1080p on text-to-video and image-to-video, sound and frames included, and half that until
  14 Dec 2026, 00:00 UTC), HappyWan Prime's on 9 Dec 2026 ($0.068 / $0.14 / $0.28 a second, the same offer), FLUX 3.1
  Video's on 10 Dec 2026 ($0.12 / $0.22 / $0.28 / $0.41 a second at 720p / 1080p / 1440p / 2160p on text-to-video and
  image-to-video, sound included; $0.13 / $0.23 / $0.30 / $0.44 on reference-to-video, the references not billed),
  MAGI-2's on 10 Dec 2026 ($0.10 a second at 1080p on all three endpoints), Kling 4.5's on 2 Jan 2027 ($0.246 a second at
  1080p on text-to-video and image-to-video, $0.197 on 15 Dec 2026; its 480p Draft Mode, $0.066 a second, is not sent to fal: the app's 480p runs on kie.ai and APIMart), PixVerse V7's on 15 Dec 2026 ($0.03552 /
  $0.07104 / $0.14208 / $0.2664 a second at 480p / 720p / 1080p / 2K on text-to-video and image-to-video, sound
  included; its reference-to-video, at the same rates plus the reference videos' seconds, is not routed), Muse Video 2's
  on 17 Dec 2026 ($0.08 a second at 720p on text-to-video, image-to-video and reference-to-video, sound included, the
  frame and references not billed), Seedance 2.6's on 22 Dec 2026 (the same on all three endpoints, with or without
  sound: $0.0234 / $0.0256 / $0.0104 per 1,000 video tokens at 720p / 1080p / 4K, at width × height × 24 / 1024 tokens a
  second, so $0.50544 / $1.24416 / $2.02176 a second for a 16:9 frame; with reference videos, $0.0140 / $0.0154 / $0.0064
  per 1,000 tokens on the clip plus the reference videos, `videoInputUsd`, so no estimate while their length is unknown).
  Ideogram 4.6's (20 Nov 2026) are per image by quality and by size: at medium (fal's default, the app sends no
  `quality`) $0.06 up to 2K (4,194,304 px), $0.12 above it ($0.20 for an edit). Every size the app sends is under 2K.
  Kling Image 4.0's (18 Nov 2026) say "$0.063 per units", Kling's own price for one image at 2K (fal's default),
  and nothing about 4K: the test lists its 4K as unpriced, so a 4K run on fal has no estimate (kie.ai prices it; Kling's own list charges
  $0.094 at 4K and $0.003 for each reference image; fal does not say whether it passes either on). fal's
  pricing API needs a key and gives one unit price per endpoint, without the tiers below, so the app does not read it.
- A price is per second of video (one rate, or one per resolution; a higher one with audio on, as on
  Kling and PixVerse 6 and 6 Max, not PixVerse V7; a promotional rate up to a date, as on Vidu Q4, FLUX.3 Max, HappyWan and HappyWan Prime), per image (by size, or by the
  output size the ratio asks for, as on GPT Image; plus each reference image, as on Seedream 5.5's and Qwen Image
  3.5's edits: `inputImageUsd`), or per started megapixel of 1024 x 1024 (FLUX.1
  [dev] and [schnell], Z-Image, Qwen Image Edit 2511).
- `estimateFalImageCost` / `estimateFalVideoCost` (`src/client/lib/fal-pricing.ts`) build the payload
  the run would send and price it: the endpoint the frames or references pick (FLUX.3 Video Draft and FLUX 3.1
  Video differ by endpoint), the resolution and duration sent, audio on unless turned off. A request the builder refuses
  has no estimate.
- Motion control is priced by the reference video's length, read by the browser when the video is
  added. A video brought back from a draft has no known length, so no estimate.
- Video editing is priced by the video's length too (up to 8 s on Grok Imagine, which keeps no more),
  at the resolution sent. A video handed over with **Edit video** brings its length from its record.
  Grok Imagine's price counts the input second as well ($0.05 / $0.07 per output second plus $0.01).
- Quality and size defaults are fal's (GPT Image at high, Ideogram at medium); GPT Image edits also pay
  for their input images, which the estimate leaves out (as Kling Image 4.0's may). An Ideogram 4.6 edit with
  `auto` keeps the source's size, and references are not downscaled: a source larger than 2048 × 2048 in area is
  billed at fal's above-2K rate ($0.20 at medium), which the estimate ($0.06) does not see. A Qwen Image 3.5 edit
  with `auto` sends no `image_size` and leaves the size to the model: it is estimated at the size picked, and fal bills
  its 2K rate ($0.024) when the model renders above 2.25 MP.

## Known gaps

- **Runs on fal record no cost.** fal returns none with a result; only the estimate before the run
  says what it should cost.
- **Style references are sent to fal for FLUX 3.1 Video, MAGI-2, Muse Video 2 and Seedance 2.6 only**, the routes with a
  reference endpoint (`referenceToVideo`), and reference videos and audio for MAGI-2 and Seedance 2.6 only (`referenceFields`). Any other video with them is
  refused on fal; prefer OpenRouter in Settings for it.
- **No multipart uploads.** Videos above 90 MB are refused.
- **The upload `PUT` host is assumed to be fal's CDN.** It is whatever `upload_url` fal returns, checked
  only for `https:` since it carries no key. The production CSP allows `fal.media`, `*.fal.media` and
  `storage.googleapis.com` for uploads and downloads; a target anywhere else would be blocked by the
  browser.
- **Cancel is best effort.** Deleting a running fal video stops polling and sends `PUT …/requests/<id>/cancel`;
  fal may still finish (and bill) a job that was already processing. Images run synchronously and are not cancelled.
