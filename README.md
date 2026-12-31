<p align="center">
  <img src="docs/brand/lockup-dark.svg" alt="" width="300">
</p>

<h1 align="center">higgsfree</h1>

<p align="center">Free, open-source AI image and video studio: Veo 3.1, Kling 3.0, Seedance 2.5, Nano Banana Pro and more on your own OpenRouter or fal key. You pay the provider per clip, at its own price, with no account and no subscription. An open-source Higgsfield alternative: use it at <a href="https://higgsfree.com">higgsfree.com</a>, or host it yourself.</p>

<p align="center">It runs in your browser: only ByteDance, Replicate and Wivy calls go through a stateless pass-through on the server. One click on Vercel, or any host that runs Next.js.</p>

<p align="center"><sub>Not the talking-avatar pipeline also called higgsfree (kunal12203/higgsfree), an unrelated project.</sub></p>

<p align="center">
  <a href="https://github.com/l-portet/higgsfree/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/l-portet/higgsfree/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Beerware license" src="https://img.shields.io/badge/license-Beerware-yellow.svg"></a>
  <img alt="Node 22+" src="https://img.shields.io/badge/node-22%2B-brightgreen">
</p>

<p align="center"><img src="docs/screenshots/image.png" alt="Image studio" width="880"></p>

## What it does

- **Image**: text to image and image to image with Nano Banana Pro, GPT-5.4 Image 2, Krea 2 and more, plus Kling Image 4.0, Qwen Image 3.5, FLUX.1 Kontext, Ideogram 4.6 and 4.5 and other fal models with a fal key, GPT Image 2.6 with an APIMart key, and GPT Image 2.6 Economy with a kie.ai key. Reference images, batches of four, 1K to 4K.
- **Video**: text to video and image to video with Seedance 2.6 and 2.5, Veo 3.1, MiniMax H3, HappyWan, FLUX 3.1 Video, Muse Video 2, Wan 3.0 and more. First and last frame, style references, native audio. With a fal key: Kling 3.0 and Kling 3.0 Motion Control (your character, moving like a reference video), Gemini Omni Flash, Vidu Q4, PixVerse 6 and more; with a fal, kie.ai or APIMart key, Kling 4.5, PixVerse 6 Max, PixVerse V7 and Gemini Omni Flash 1.2; with a fal or APIMart key, MAGI-2.
- **Video editing**: change a clip in plain words ("make it snow", "swap the jacket for a red one", "remove the car"), keeping its motion and framing. FLUX Video Edit and Runway Aleph 2 on OpenRouter; with a fal key, Kling O3 Edit, Gemini Omni Flash Edit, Grok Imagine Edit and Wan 2.7 Edit too. Upload a video, or press **Edit video** on any clip you made.
- **Favorites**: press the heart on any run to keep it in one place, with folders you create: drag runs onto a folder, or pick one from the heart's menu.
- **AI Prompt Editor** (video): ask GPT-6 Luna to rewrite your prompt ("more cinematic", "add rain"), preview the shot as six frames in one picture with GPT Image 2.5 Flare, or drop in a clip and have Gemini 4 Argon write the prompt that recreates it, with your instructions. All run on your OpenRouter key and show what they cost.
- **Video ready alerts**: a ding and / or a system notification when a video finishes, switched on in Settings › Notifications. They work while the site is open in a tab, even in the background.
- **Your keys, your browser**: one OpenRouter key for every provider, billed at provider price, and an optional [fal](https://fal.ai) key for the models only fal has. The keys stay in this browser's localStorage, the library (every generation and its file) in its IndexedDB, and you can export it all as a zip any time. No account, no database, nothing in between, with one exception: ByteDance's, Replicate's and Wivy's APIs refuse browser calls, so those three keys and their requests pass through the app's server, which forwards them and stores nothing.

## Quick start (local)

Requires Node 22+ and [pnpm](https://pnpm.io). Get a key at [openrouter.ai/keys](https://openrouter.ai/keys).

```bash
git clone https://github.com/l-portet/higgsfree.git
cd higgsfree
pnpm install
pnpm dev
```

Open http://localhost:3000 and paste your key behind **Add key** (top right). That's it: no database and no environment variable to set (`pnpm dev` also serves the ByteDance, Replicate and Wivy pass-throughs).

## fal (optional)

[fal](https://fal.ai) is a second provider, for models OpenRouter does not have: Kling 3.0 Pro and Standard, Kling 3.0 Motion Control (a character image plus a reference video, optional prompt; the character moves like the video, for as long as the video), video editors (Kling O3 Edit, Gemini Omni Flash 1.1 and 1.2 Edit, Grok Imagine Edit, Wan 2.7 Edit), Kling 4.0, Kling 4.5 (a preview), Gemini Omni Flash 1.1 and 1.2, FLUX.3 Max, FLUX.3 Video Draft, Kling O3 Pro, Vidu Q4, PixVerse 6, 6 Max and V7, MAGI-2, LTX 2.3, Kling Image 4.0, Qwen Image 3.5, FLUX.1 Kontext, Ideogram 4.6 and 4.5 and more.

- **Add a key** when you need it: pick a fal model and press Generate, and a small dialog asks for the fal key ("Save and generate" finishes the job). It is also in Settings › Keys, next to **Test connection** and **Remove key**. Get one at [fal.ai/dashboard/keys](https://fal.ai/dashboard/keys).
- **Every model is listed, whatever keys you have.** Pick one whose provider has no key and a small notice above the prompt says which provider it runs on; Generate opens the key dialog for that provider. That goes both ways: a fal-only model with only an OpenRouter key, an OpenRouter-only model with only a fal key.
- **With both keys, every model works.** A few models are on both (Nano Banana Pro, Nano Banana 3, Nano Banana 2, GPT Image 2, 2.6 Flare and 2.6 Sunburst, MiniMax H3 Image, Seedream 5.5, MAI-Image-2.7, FLUX 3.1 Image, Muse Image 2, Seedance 2.6 and 2.5, MiniMax H3 and H3 Max, HappyWan and HappyWan Prime, FLUX 3.1 Video, Muse Video 2, FLUX Video Edit). A video goes to whichever is cheaper for that run: the price next to Generate shows the provider's logo, and hovering it compares the two. "Run models both providers offer on" in Settings › Keys picks who runs the images, and videos that cost the same on both (OpenRouter by default). A model only one provider has always runs there.
- **Both keys stay in this browser**, and each one is only sent to its own provider. A video you run a fal model on (a motion-control reference, or a video to edit) is uploaded to fal's storage; a video you edit on OpenRouter goes inline in the request ([SECURITY.md](SECURITY.md) has what that means).
- Runs on fal show an estimate from fal's own prices, which can differ from OpenRouter's for the same model. fal returns no cost with a result, so runs on fal record none.

The rules are in [docs/FAL.md](docs/FAL.md).

## kie.ai (optional)

[kie.ai](https://kie.ai) runs many of the same models for less: Veo 3.1, Kling 3.0, 4.0 and 4.5 (a preview), MiniMax H3, Wan, Grok Imagine, Gemini Omni Flash 1.1 and 1.2, PixVerse 6, 6 Max and V7, Vidu, Nano Banana Pro, Nano Banana 3, GPT Image 2, 2.6 Flare and 2.6 Sunburst, Seedream 5.5, MiniMax H3 Image, Kling Image 4.0, Qwen Image 3.5 and more; GPT Image 2.6 Economy runs only there. Add a key in Settings › Keys (get one at [kie.ai/api-key](https://kie.ai/api-key)) and a video goes to kie whenever it is the cheapest for that run; the tooltip on the price compares every provider. kie records what each run cost. Inputs sent to kie are uploaded to its file host first (public urls, kept 24 hours). The rules are in [docs/KIE.md](docs/KIE.md).

## APIMart (optional)

[APIMart](https://apimart.ai) is another provider with its own prices: Veo 3.1 (8 s clips), Seedance, MiniMax H3, Wan, Kling 3.0, 4.0 and 4.5 (a preview; its 480p runs there and on kie.ai, not on fal), PixVerse 6, 6 Max and V7, Vidu, Gemini Omni Flash 1.1 and 1.2, FLUX.3 Video, and images like Nano Banana Pro and GPT Image 2 for a few cents, plus MiniMax H3 Image and Nano Banana 3; GPT Image 2.6, Seedance 1.5 Pro and MAGI-2 run only there. Add a key in Settings › Keys (get one at [apimart.ai/keys](https://apimart.ai/keys)) and a video goes there whenever it is the cheapest. Estimates use APIMart's Gold-tier prices; the real cost of each run is recorded. Images you send are uploaded to APIMart's file host (public urls, kept 72 hours). The rules are in [docs/APIMART.md](docs/APIMART.md).

## Revana (optional)

[Revana](https://revana.si) runs many of the same models behind one key at its own prices: Seedance 2.5 and 2.0, Veo 3.1, Kling 3.0 Standard, 4.0 and O1, MiniMax H3, Wan, Grok Imagine, Gemini Omni Flash 1.1, PixVerse 6, Vidu Q4, and images like Nano Banana Pro and 3 and GPT Image 2. Add a key in Settings › Keys (get one at [revana.si](https://revana.si/signup)) and a run goes there whenever it is the cheapest. Estimates use Revana's list prices; the real cost of each run is recorded. Inputs you send are uploaded to Revana's storage (links kept 14 days). The rules are in [docs/REVANA.md](docs/REVANA.md).

## ByteDance (optional)

ByteDance runs its own Seedance models (2.5, 2.0, 2.0 Fast and 2.0 Mini) on [BytePlus ModelArk](https://ai.byteplus.com/ark/region:ap-southeast-1/docs/model-list), at ModelArk's prices. Add a key in Settings › Keys (get one at [BytePlus ModelArk](https://ai.byteplus.com/ark/region:ap-southeast-1/apikey), then activate each Seedance model on its [activation page](https://ai.byteplus.com/ark/region:ap-southeast-1/openManagement)) and a run goes there whenever it is the cheapest; the real cost of each run is recorded from the tokens ModelArk bills. Frames and style references go inline in the request (up to 4 MB in all); videos and reference audio go to other providers.

**Unlike the other providers, your ByteDance key is sent to the higgsfree server**: ModelArk blocks calls from a browser (no CORS on its errors and its files, and its image API refuses the key), so the browser sends ByteDance calls to `/api/bytedance/…` on its own origin and the server forwards each one to ModelArk's API, and streams the finished video back. It only forwards the calls the app makes, and it never stores or logs the key or anything else. Settings says so next to the key field. Not tried with a real key yet. The rules are in [docs/BYTEDANCE.md](docs/BYTEDANCE.md).

## Replicate (optional)

[Replicate](https://replicate.com) runs 40 of these models as official models at list prices: Seedance 2.5 and 2.0, Veo 3.1, Kling 3.0 and 4.0, Wan 3.0, MiniMax H3, Grok Imagine, Runway Gen-4.5, FLUX.3 Video, PixVerse 6 and V7, and images like Nano Banana Pro and 3, GPT Image 2, Krea 2 and FLUX.1. Add an API token in Settings › Keys (create one at [replicate.com/account/api-tokens](https://replicate.com/account/api-tokens)) and a run goes there whenever it is the cheapest. Estimates use Replicate's list prices; its API does not say what a run cost, so none is recorded. Frames and reference images go inline in the request (up to 4 MB in all); anything that needs a video or audio as input goes to other providers.

**Like ByteDance's, your Replicate key is sent to the higgsfree server**: Replicate's API answers browsers from replicate.com only, so the browser sends Replicate calls to `/api/replicate/…` on its own origin and the server forwards each one. It only forwards the three calls the app makes (run an official model, read a prediction, read the account as the key test), and it never stores or logs the key or anything else. Finished files are read by the browser straight from Replicate's CDN. Settings says so next to the key field. Not tried with a real key yet. The rules are in [docs/REPLICATE.md](docs/REPLICATE.md).

## Wivy (optional)

[Wivy](https://wivy.ai) bills a prepaid USD balance at its published API rates. One model runs there for now: **Seedance 2.5, from text only** (the one model whose Wivy id is in its public docs). At 480p its published rate, $0.04 a second, is the cheapest of every provider, so with a key a 480p Seedance 2.5 clip from text goes there; at 720p Wivy publishes no API rate, so a provider with a price runs it (an unpriced route never wins over a priced one). Add a workspace API key with the `requests:write` and `requests:read` scopes in Settings › Keys (create one at [wivy.ai/dashboard/api-keys](https://wivy.ai/dashboard/api-keys)). Frames, references and the sound switch go to other providers: Wivy's media fields take its own asset ids or public urls, and its docs show no sound switch. Its docs do not say which fields hold a run's cost, so none is recorded.

**Like ByteDance's and Replicate's, your Wivy key is sent to the higgsfree server**: Wivy's API refuses browser calls, so the browser sends Wivy calls to `/api/wivy/…` on its own origin and the server forwards each one. It only forwards the four calls the app makes (start a generation, read its status, read its result, read the balance as the key test), and reads the finished video from the url Wivy's result gives (without the key), since Wivy's file host is not documented. It never stores or logs the key or anything else. Settings says so next to the key field. Not tried with a real key yet. The rules are in [docs/WIVY.md](docs/WIVY.md).

## Deploy

`pnpm build` is a normal Next.js build: every page is prerendered as a static file, plus three server routes, the ByteDance, Replicate and Wivy pass-throughs (`src/app/api/bytedance`, `src/app/api/replicate`, `src/app/api/wivy`).

The build reads two things from the network: OpenRouter's public video and image catalogs (`GET /api/v1/videos/models` and `/api/v1/images/models`, no key). They price the per-clip tables on `/pay-per-clip` and the home page the way the app prices a run, and set which models the guide pages (`/openrouter`, `/fal`, `/video-editing`, `/motion-control`) list on an OpenRouter key. If they can't be reached, the build goes on with the bundled catalog, and the pages say so or name no OpenRouter model.

- **Vercel**: import the repo at [vercel.com/new](https://vercel.com/new). Nothing to configure: Vercel serves the pages and runs the pass-throughs as functions. The checked-in `vercel.json` only adds the `X-Content-Type-Options: nosniff` and `frame-ancestors 'none'` headers.
- **Any Node host**: `pnpm build && pnpm start` (Node 22+; `PORT` picks the port).
- **Docker**: see [Self-hosting with Docker](#self-hosting-with-docker).
- **Other hosts that run Next.js** (Netlify, Cloudflare and others, through their Next.js adapters) should work the same way, but have not been tried.

A host that only serves files (GitHub Pages, S3, a plain nginx) can no longer run the app: since the build has a server route, there is no static export any more.

The host never sees your library, nor any key but ByteDance's, Replicate's and Wivy's: the browser talks to OpenRouter, fal, kie.ai, APIMart and Revana directly and keeps everything else on your machine. ByteDance, Replicate and Wivy calls (key, prompt, images) pass through the host's server on their way to ModelArk, Replicate and Wivy, as do ByteDance's and Wivy's finished videos, and nothing of them is kept. [SECURITY.md](SECURITY.md) spells out what a hosted copy can and cannot see.

## Configuration

All optional, all read by `next build` only and inlined into the pages (see `.env.example`).

| Variable | Default | What it does |
|---|---|---|
| `APP_URL` | `http://localhost:3000` | Public url of the site, for social-card metadata. On Vercel it defaults to the production domain. |
| `NEXT_PUBLIC_OPENROUTER_BASE_URL` | `https://openrouter.ai` | Where OpenRouter calls go. Proxies only; the key and the Content-Security-Policy follow it. |
| `NEXT_PUBLIC_APP_NAME` | `higgsfree` | Sent to OpenRouter as `X-Title` for app attribution. |
| `NEXT_PUBLIC_CLARITY_ID` | `z9kdvhwh47` | Microsoft Clarity project that production builds report to. |

## Your data

Everything lives in the browser profile you use the app in:

- **The OpenRouter key** is in localStorage (`higgsfree.apiKey`) and is only ever sent to openrouter.ai. **Remove key** in Settings › Keys deletes it.
- **The fal key**, if you add one, is in localStorage (`higgsfree.falKey`) and is only ever sent to fal's API hosts. **Remove key** in Settings › Keys deletes it. The kie.ai, APIMart and Revana keys work the same way.
- **The ByteDance key**, if you add one, is in localStorage (`higgsfree.bytedanceKey`) too, but it goes with each ByteDance call to the app's own server, which forwards it to ModelArk's API (`ark.ap-southeast.bytepluses.com`) and never stores or logs it.
- **The Replicate key**, if you add one, is in localStorage (`higgsfree.replicateKey`) and travels the same way: with each Replicate call to the app's own server, which forwards it to Replicate's API (`api.replicate.com`) and never stores or logs it.
- **The Wivy key**, if you add one, is in localStorage (`higgsfree.wivyKey`) and travels the same way: with each Wivy call to the app's own server, which forwards it to Wivy's API (`wivy.ai/api/v1`) and never stores or logs it.
- **The library** (records, generated images and clips, reference images and videos) is in IndexedDB (database `higgsfree`). Media are displayed through object urls. Nothing is uploaded anywhere, except a video you run a fal model on (a motion-control reference, or a video to edit), which goes to fal's storage when you run it.

Production builds also load Microsoft Clarity, which records sessions, including text shown on screen that it does not mask, such as your saved prompts. It never runs under `pnpm dev` or on `localhost`, and setting `window.CLARITY_DISABLED_ENV = true` before the app hydrates keeps it off. See [SECURITY.md](SECURITY.md).

What follows from that:

- Clearing site data, a private window or another browser profile means an empty library and no keys. The same url in two browsers is two separate libraries.
- Browsers may evict site data when disk space runs low. After the first completed generation the app asks the browser for persistent storage; **Protect** in Settings › Library asks again if it was declined. Safari clears site data after 7 days without a visit unless the app is added to the Home Screen or Dock.
- Settings › Library shows usage against the browser's quota, counts and sizes, and has **Export library…** (a zip with every generation, its file and the reference images; streamed to a save dialog on Chromium, a plain download elsewhere), **Import…** (the same zip, into this or any other browser; records already present are skipped) and **Delete everything**. Export regularly.
- When the quota is full, a generation that finished is marked failed with its cost (OpenRouter has already charged). Export, delete older runs and retry.
- This is a clean break from the previous server-based version: a `data/` directory, a Blob store or a Turso database is not migrated.

## Models

Curated: 30 image models and 55 video models (8 of them video editors) with their real limits (sizes, durations, resolutions, audio); 13 of the image models and 28 of the video models are not on OpenRouter (they run on fal, some on kie.ai or APIMart too, Kling O1, Wan 2.7 and Wan 2.6 on kie.ai, APIMart or Revana since OpenRouter delisted them, GPT Image 2.6 and Seedance 1.5 Pro on APIMart only, MAGI-2 on fal and APIMart, GPT Image 2.6 Economy on kie.ai only, and GPT Image 1.5 on Replicate only). Full list in [docs/MODELS.md](docs/MODELS.md). To change names, featured models or descriptions, edit `src/shared/models.ts`.

The browser also reads OpenRouter's public model catalogs at startup, with or without a key (cached 10 minutes). Video options and prices follow what OpenRouter publishes, and any video or image model OpenRouter adds shows up on its own as an unverified entry; about 45 more image models are available that way today. Video models OpenRouter stops listing leave the picker, unless another provider (fal, kie.ai, APIMart, Revana) also has them. fal-only models do not depend on OpenRouter's catalogs.

Cost estimates are shown before you generate, from the prices of whichever provider will run it; the actual cost reported by OpenRouter is saved with each result. fal reports no cost, so runs on fal record none.

## How it works

Next.js (App Router): `next build` prerenders every page as plain HTML, CSS and JS, and the only server code is the three pass-throughs: ByteDance's (`src/server/bytedance-proxy.ts`, mounted at `src/app/api/bytedance/[...path]/route.ts`), Replicate's (`src/server/replicate-proxy.ts`, at `src/app/api/replicate/[...path]/route.ts`) and Wivy's (`src/server/wivy-proxy.ts`, at `src/app/api/wivy/[...path]/route.ts`). The pages are thin shells; the React client does everything else.

- **OpenRouter** is called straight from the browser with your key (`src/client/lib/openrouter.ts`, request bodies in `payloads.ts`). OpenRouter allows cross-origin requests on every endpoint the app uses. Provider errors are kept verbatim so the supported values show on the card. The rules are in [docs/OPENROUTER.md](docs/OPENROUTER.md).
- **fal** is called straight from the browser too, with the fal key (`src/client/lib/fal.ts`, request bodies in `fal-payloads.ts`): images in one request to `fal.run`, videos through fal's queue, polled like OpenRouter's. Results come from fal's CDN without the key. With both keys, `providers.ts` picks who runs a model both offer. The rules are in [docs/FAL.md](docs/FAL.md).
- **kie.ai** likewise (`src/client/lib/kie.ts`, request bodies in `kie-payloads.ts`): inputs uploaded to kie's file host, then `createTask` and `recordInfo` polled until the result url is there, for images and videos alike. A run goes to the cheapest provider with a key that can take it (`routeQuotes` in `video-cost.ts`), unless one is picked next to Generate. The rules are in [docs/KIE.md](docs/KIE.md).
- **APIMart** the same way (`src/client/lib/apimart.ts`, request bodies in `apimart-payloads.ts`); kie and APIMart share one task flow in the engine (`task-providers.ts`). The rules are in [docs/APIMART.md](docs/APIMART.md).
- **Revana** through the same task flow (`src/client/lib/revana.ts`, request bodies in `revana-payloads.ts`, its model list and prices in `src/shared/revana-models.ts`). The rules are in [docs/REVANA.md](docs/REVANA.md).
- **ByteDance** (BytePlus ModelArk) through the same task flow, for videos only (`src/client/lib/bytedance.ts`, request bodies in `bytedance-payloads.ts`, its models and token prices in `src/shared/bytedance-prices.ts`), but not from the browser: ModelArk refuses browser calls, so the client calls the pass-through on its own origin, which forwards exactly the task submit, the task poll and the key test to ModelArk's API with the key it was sent, and streams finished videos from ModelArk's storage. It keeps nothing. The rules are in [docs/BYTEDANCE.md](docs/BYTEDANCE.md).
- **Replicate** through the same task flow, images and videos (`src/client/lib/replicate.ts`, request bodies in `replicate-payloads.ts`, each model's fields and prices in `src/shared/replicate-models.ts`), and through a pass-through too: Replicate's API answers browsers from its own site only, so the client calls `/api/replicate/…`, which forwards exactly the prediction submit, the prediction poll and the key test with the key it was sent, and keeps nothing. Results are fetched by the browser from Replicate's CDN. The rules are in [docs/REPLICATE.md](docs/REPLICATE.md).
- **Wivy** through the same task flow, for Seedance 2.5 from text only (`src/client/lib/wivy.ts`, request bodies in `wivy-payloads.ts`, its models' fields and published prices in `src/shared/wivy-models.ts`), and through a pass-through: Wivy's API refuses browser calls, so the client calls `/api/wivy/…`, which forwards exactly the generation start (with its idempotency key), its status, its result and the key test with the key it was sent, and streams the finished video from the url Wivy's result names. It keeps nothing. The rules are in [docs/WIVY.md](docs/WIVY.md).
- **Storage** is IndexedDB: a `generations` store for the records and a `media` store for the Blobs (`gen_abc.png`, `gen_abc.mp4`, `up_xyz.jpg`), shown through object urls.
- **Image jobs** are N parallel calls in the tab that submitted them. A call cannot be resumed: if that tab closes, the job is lost (OpenRouter still charges) and the next visit marks it failed as "Interrupted…" with a Retry button. The tab warns before unloading while images are in flight.
- **Video jobs** are submitted to `/api/v1/videos` (or fal's queue), then polled every 6 seconds by whichever open tab holds the job's Web Lock. The finished clip is downloaded straight into IndexedDB (with the key from OpenRouter, without it from fal's CDN). A steward in every tab adopts video jobs nobody is driving, so closing and reopening the app resumes polling. Jobs only advance while a tab is open; nothing runs when the site is closed.
- At most 8 generations are active at once per browser.
- **Tabs** stay in sync over a BroadcastChannel: every write to IndexedDB is published to the other open tabs.
- **Export** is a zip (`manifest.json`, `generations.json`, `media/<id>`) written with zip.js; import reads the same format.

## Self-hosting with Docker

The image runs Next's standalone Node server (`node:22-slim`, as the unprivileged `node` user) on port 80 inside the container: the pages, and the ByteDance, Replicate and Wivy pass-throughs. It sends the same security headers as `vercel.json`. No volumes, no environment: the container holds nothing of yours.

```bash
docker compose up -d   # http://localhost:3000 (set PORT to change the host port)
```

## Development

```bash
pnpm dev        # Next.js dev server on :3000
pnpm build      # production build: prerendered pages + the ByteDance, Replicate and Wivy pass-throughs
pnpm start      # serve that build (pnpm preview does the same)
pnpm test       # vitest in Node with fake-indexeddb; the engine runs against a mocked OpenRouter and fal
pnpm typecheck
pnpm lint
```

Docs: [OpenRouter integration](docs/OPENROUTER.md), [fal integration](docs/FAL.md), [models](docs/MODELS.md), [design](docs/DESIGN.md), [contributing](CONTRIBUTING.md), [security](SECURITY.md).

## Brand assets

The mark (a looped script F, black on a green tile), the lockups and the app icons live in
[docs/brand/](docs/brand/), traced from the original artwork in `docs/brand/logo-source.png`. Sizes,
clear space and colour rules are in [docs/brand/BRAND.md](docs/brand/BRAND.md). Use the files as
they are: no recolouring, no effects, no stretching.

## License

Beerware. higgsfree is an independent project and is not affiliated with Higgsfield AI. Provider names and logos identify the model providers and belong to their owners.
