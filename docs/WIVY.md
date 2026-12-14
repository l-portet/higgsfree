# Wivy integration

[Wivy](https://wivy.ai/) is a provider like the others: with a Wivy workspace API key, the models it serves that the
app can call can run there, and a run goes there whenever it is the cheapest (see
[Which provider runs a model](FAL.md#which-provider-runs-a-model)). It bills a prepaid USD Developer balance at its
published API rates.

**Today one catalog model runs on Wivy: Seedance 2.5, from text only.** It is the one model whose Wivy id
(`seedance-2.5`) appears in Wivy's public docs. At 480p, Wivy's published $0.04 a second is the cheapest of every
provider, so with a Wivy key a 480p Seedance 2.5 clip from text goes there; at 720p Wivy publishes no API rate, so
the run goes to a provider that has one.

**Like ByteDance and Replicate, Wivy is not called from the browser.** Its API refuses browser calls, so the browser
sends them to this site's own server, which forwards each one. Everything below was read from Wivy's public docs
(<https://wivy.ai/docs>, [`/docs/generations`](https://wivy.ai/docs/generations),
[`/docs/file-uploads`](https://wivy.ai/docs/file-uploads)) and its [pricing page](https://wivy.ai/pricing), and probed
without a key, on 14 Dec 2026. **No run has been verified end to end with a real key yet** (the route is
`verified: false`).

## Why a server

Probed with `curl` from foreign origins (`Origin: https://example.com`, `https://higgsfree.vercel.app`), no key:

| What | Result |
| --- | --- |
| Preflight, `POST /api/v1/generations`, `/api/v1/models`, `/api/v1/balance` | 204 with `allow: GET, HEAD, OPTIONS, POST`, **no `Access-Control-Allow-Origin`**: a browser refuses to send the call |
| `GET /api/v1/models` with an `Origin` | 401 `{"error":{"code":"INVALID_API_KEY",…}}`, no `Access-Control-Allow-Origin` either |

Wivy's docs also say to keep workspace keys "out of browser code". Its file host (where finished outputs are) is not
named in the docs and could not be probed without a key, so the browser does not read results from it either: the
server does (below).

## The pass-through (`src/server/wivy-proxy.ts`)

Mounted at `src/app/api/wivy/[...path]/route.ts` (Node runtime, `maxDuration = 300` so a finished video can stream
through). It is **not an open proxy**: it forwards four calls to `https://wivy.ai/api/v1`, and reads one kind of
file, and nothing else.

| Browser → same origin | Server → Wivy |
| --- | --- |
| `POST /api/wivy/v1/generations` (JSON, ≤ 256 KB, `Idempotency-Key: <UUID>`) | `POST …/generations` |
| `GET /api/wivy/v1/generations/<id>` | `GET …/generations/<id>` |
| `GET /api/wivy/v1/generations/<id>/result` | `GET …/generations/<id>/result` |
| `GET /api/wivy/v1/balance` (the key test) | `GET …/balance` |
| `GET /api/wivy/media/<id>` | `GET …/generations/<id>/result` with the key, then the first output's url, **without** the key |

- `<id>` must match `^[A-Za-z0-9][A-Za-z0-9_-]{7,127}$` (`src/shared/wivy-proxy.ts`): Wivy's docs do not show the
  generation id's format, so this takes any id that cannot change the upstream path. The `Idempotency-Key` must be a
  UUID.
- Anything else is refused before it leaves the server: 404 for any other path (models, runtime schemas, quotes,
  requests, uploads, assets), 405 for any other method, 400 for any query, a malformed id or a missing idempotency
  key, 401 for a missing or non-`Bearer` key, 415 for a non-JSON body, 413 over 256 KB.
- Only `Authorization` (and `Content-Type` and `Idempotency-Key` on the start) go upstream: no cookies, no other
  header.
- The key is read from the incoming `Authorization` header and used for that one upstream call. Nothing stores,
  caches or logs it: no module state, no `console` call, `cache: "no-store"` upstream and `Cache-Control: no-store`
  on every answer, fixed error messages in Wivy's own shape (`{ error: { code, message } }`, e.g. `502
  UPSTREAM_UNREACHABLE`, `504 UPSTREAM_TIMEOUT`), redirects from Wivy's API not followed.
- Wivy's status and body come back as they are; only `Content-Type` and `Retry-After` (as seconds or an HTTP date)
  are copied from its headers, so its real errors and its rate-limit pauses reach the browser.
- **The media route.** The server reads the generation's result from Wivy with the key, takes the first output's url
  from `data.outputs`, and streams the file from it without the key. The browser cannot choose what is fetched: the
  url only ever comes from Wivy's own answer. On top, it must be https on the default port, with no credentials, and
  a public host name (no IP literal, no `localhost`, no single-label or `.local` / `.internal` name), and so must each
  of up to three redirects. The answer is served as `video/*` or `image/*` (anything else as
  `application/octet-stream`), with `Content-Security-Policy: default-src 'none'; sandbox` and `nosniff`. A result not
  stored yet answers `409 RESULT_PENDING` (the browser retries); no output, or one on a host it does not fetch, ends
  the run.

The shared helpers of the pass-throughs (reading a body up to a size, the `Bearer` check) are in
`src/server/pass-through.ts`. The page's CSP needs no Wivy entry: everything goes through this origin (`'self'`).

## Client (`src/client/lib/wivy.ts`)

- `Authorization: Bearer <workspace API key>`, sent only to the pass-through on the app's own origin
  (`assertWivyOrigin` allows paths under `/api/wivy/v1/` and `/api/wivy/media/` and nothing else). The key needs the
  `requests:write` and `requests:read` scopes ([Authentication](https://wivy.ai/docs#authentication)).
- `submit` starts a one-step generation (`POST /generations` `{ model, mode, input }`) with one new
  `Idempotency-Key` UUID (from `crypto.randomUUID`, or `crypto.getRandomValues` on a copy served over plain http,
  where the former does not exist); when the answer is lost (no connection, a 502 / 503 / 504), the same body goes again once
  with the same key, and Wivy answers with the same generation rather than charging for a second one. A 4xx is not
  retried. The record stores `/api/wivy/v1/generations/<id>` as its polling url.
- `generation` reads `data.status`: `preparing`, `queued` and `running` keep polling; `succeeded` then reads
  `/result`, and the run is done once the result is stored (`RESULT_PENDING` or `data.pending: true` keep polling);
  `failed` ends the run with `data.error`; `review` ends it too, with a message not to resubmit. Once stored, the
  output is read through the media route whatever its shape in `data.outputs`: one the app cannot read ends the run
  with "Wivy made generation <id>, but higgsfree can't download it (…). It is in your Wivy dashboard.", not with "no
  video url", since Wivy has charged for it by then.
- `download` reads `/api/wivy/media/<id>` with the key (above). The file host's own refusal (an expired signed link,
  a hiccup: `FILE_HOST_ERROR`) is a plain 502 that the engine retries, and each try re-reads the result, so it gets a
  fresh link; no output, or an output off a public https host, ends the run.
- `testKey` reads `/balance`, which costs nothing. A 403 there still counts as a working key (Wivy knew it; it only
  lacks `usage:read`). The balance's figures are **not** read: Wivy's docs say it holds the available and held USD
  balance as decimal strings but do not name the fields, so the key menu says "On wivy.ai".
- **`Retry-After`.** A 429 whose `Retry-After` is up to 30 s is waited out once, in place, and the call made again
  (the generation start with the same idempotency key); a longer pause, or a second 429, is thrown, and the engine
  tries again on its next poll. The engine polls every 6 s (Wivy asks for 3 to 5 s).
- A copy of the app with no server (a 404 or 405 that is not JSON) says "This copy of higgsfree has no server to
  pass Wivy calls on…".

## Errors

`{ error: { code, message, requestId } }`; the message shown carries Wivy's request id, which its support asks for.
401 → "Wivy rejected the API key" ("Invalid Wivy key" in the key test), 403 → "Wivy refused the key: it needs the
requests:write and requests:read scopes…", 402 → "Not enough Wivy balance: …", 422 (an input refused) → 400 with
Wivy's message, 429 → as it comes. `RESULT_PENDING` on a result keeps the run polling, `GENERATION_FAILED` ends it.

## Requests (`wivy-payloads.ts`)

Wivy publishes each model's input fields at `GET /api/v1/models/<id>/runtime`, which needs a key. Without one, the
builder sends only what the public docs show, as text to video:

| Field | Sent | Source |
| --- | --- | --- |
| `model` | `seedance-2.5` | Documented (every example) |
| `mode` | `text-to-video` | Documented (quote example) |
| `input.prompt` | the prompt (required) | Documented |
| `input.resolution` | `480p` or `720p` | `480p` documented; **`720p` assumed** (Seedance 2.5's own, and listed on the pricing page's plan table) |
| `input.duration_seconds` | 4 to 30, snapped to the catalog | `4` and `5` documented; **the range is assumed** (Wivy's API page says "4–30 s") |
| `input.aspect_ratio` | the ratio, when one is picked | Documented on `reference-to-video` (`9:16`); **on `text-to-video`, and the other ratios, assumed** |

Refused (a 400, which sends the run to another provider):

- **Frames and style references.** Seedance 2.5's `image-to-video` mode takes `first_image_id` and its
  `reference-to-video` mode `reference_image_ids` (documented), and on the one-step endpoint those fields take Wivy
  asset ids or public https urls. The app's images are data URLs in the browser, with no public url, and Wivy's
  upload flow (allocate, POST a signed storage form, complete, wait until `ready`) posts to a storage host its docs
  do not name, so it cannot be allowed or checked without a key. Not wired.
- **Reference videos and audio** (`reference_video_ids`, `reference_audio_ids`), for the same reason.
- **The sound turned off.** Wivy's docs show no sound switch, so none is sent and a run plays whatever Wivy makes by
  default; a request for silence goes elsewhere. The run records no `audio` value.

## Prices (`wivy-pricing.ts`)

**Only rates Wivy publishes for its API, and only for exactly what each covers.** The pricing page's header says
"API rates shown above · Creative plan rates are based on credits below"; its model captions say "From $… " with a
hover title naming the resolution and mode. Read with `curl` on 14 Dec 2026:

| Model | Published API rate | Covers | In the app |
| --- | --- | --- | --- |
| Seedance 2.5 | $0.04 / s | 480p · Text to video | **Priced** (480p text to video) |
| Kling 4.0 | $0.09 / s | 720p · Text to video, without reference video | Not routed |
| Grok Imagine 1.5 | $0.01 / s | 480p · Text to video, without reference images | Not routed |
| Nano Banana 2.1 | $0.0192 / image | 1K · Text to image | Not routed (not in the catalog) |
| GPT Image 2.6 | $0.021 / image | Low quality · Text to image | Not routed |
| Seedream v5 Pro | $0.03 / image | 2K · Text to image | Not routed (not in the catalog) |
| GPT Image 2 | from $0.0058 / image | (quality and size not stated) | Not routed |

The Creative plans' credit rates (credits × $ per credit, e.g. "Seedance 2.5 · 720p 25.5/sec") are a separate,
credit-funded balance, not API prices ("API, SDK and MCP calls use your Developer USD balance at the published API
rates"), and are not used.

So Seedance 2.5 on Wivy costs $0.04 × seconds at 480p from text, and has **no price** at 720p. How an unpriced route
is handled (`routeQuotes` in `video-cost.ts`, the rule every provider follows):

- Whenever any provider that takes the request and has a key has a price, only priced providers are compared: an
  unpriced Wivy route **never** wins over a priced one.
- When no provider has a price, the first in the catalog's order runs it, and Wivy is last in that order
  (`PROVIDER_IDS`).
- When Wivy is the only provider with a key, it runs the request (`one-ready`), and the composer shows no estimate.
- The public price tables (`/pay-per-clip`, the home page's About section) leave Wivy out: they price 720p clips,
  for which Wivy publishes no API rate, so its row would only say "No price" (`PROVIDER_ORDER` in `clip-prices.ts`).

Wivy's docs do not name the fields of a generation's `operation` (held amount, charge), so **no cost is recorded on
the run**: the estimate is all the app shows.

## Models

One catalog model has a `wivy` route (`wivy: { model, verified }` in `models.ts`):

| Catalog model | Wivy model | Mode | Priced |
| --- | --- | --- | --- |
| Seedance 2.5 | `seedance-2.5` | `text-to-video` | 480p at $0.04/s; 720p unpriced |

**Not wired**, though Wivy lists them (pricing page and API page, 14 Dec 2026), because their Wivy model ids are not
in its public docs. The API page's marketing snippets (`POST /v1/queue/kling/kling-4.0/image-to-video`,
`"model": "bytedance/seedance-2.5"` on `api.wivy.ai/v1/generate`) contradict the documented API (`/api/v1/generations`
with `"model": "seedance-2.5"`), so they confirm nothing; showcase image folders (`nano-banana-2.1/`) are not ids
either. `GET /api/v1/models` with a key would list them.

| Wivy lists | In the catalog |
| --- | --- |
| Seedance 2.0, Veo 3.1, Kling 4.0, Wan 3.0, Grok Imagine 1.5, Gemini Omni Flash 1.1 | Yes |
| Nano Banana 2, Nano Banana Pro, GPT Image 2, GPT Image 2.6 | Yes |
| Seedance 2.5 Flash (`seedance-2.5-flash`, the one other id in the docs), PixVerse v5.5, MiniMax, Genzo, OmniHuman 2, Kling Avatar 2.0 | No |
| Nano Banana 2.1, Seedream v5 Pro, Flux 2 Pro, Recraft v3, Imagen 4, WAN 2.6 Image | No |
| Eleven v4 / v3 (audio) | No (the app makes no audio) |

To wire one: read its id from `GET /api/v1/models` and its fields from `…/runtime?mode=text-to-video` with a key, add
an entry to `WIVY_MODELS` (`src/shared/wivy-models.ts`) with only the published API rate for exactly what it covers,
and a `wivy` route to the catalog model. Image models also need an image path in `task-providers.ts` and
`image-cost.ts` (both refuse Wivy today).

## Refreshing

- Docs: <https://wivy.ai/docs>, `/docs/generations`, `/docs/file-uploads`, `/docs/mcp` (all server-rendered; the
  JavaScript / Python samples are in the page's RSC payload and in its `CodeExample` chunk).
- Prices: `curl -A "Mozilla/5.0" https://wivy.ai/pricing`, then the `exact-carousel-caption` spans (model, `From $…`
  and the `title` naming the resolution and mode) and the two header rates (`sc-interp`).
- CORS: an `OPTIONS` preflight to `https://wivy.ai/api/v1/generations` with an `Origin` header.

## Not verified

No key was available, so none of this has run against Wivy:

- **the shape of an output** in `data.outputs`: the docs say "signed media URLs" without showing one item; the app
  takes an https string, or an object's `url` (else its first https value);
- **the file host**: not documented; the server fetches any public https host Wivy's result names (above);
- **`review`** taken as the end of a run (the docs say to inspect it and not resubmit, not whether it can still
  succeed);
- **the HTTP status of `RESULT_PENDING`** (read by its code, whatever the status);
- **the generation id's format** (any safe id is accepted);
- the assumed values above (`720p`, the ratios on text to video, 4 to 30 s) and what Seedance 2.5 on Wivy does with
  sound by default;
- whether the 480p "From $0.04 / s" rate holds for every length and ratio, with sound (the caption names no other
  condition).
