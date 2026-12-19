import type { Metadata } from "next";
import { GuideFooter } from "@/components/content/About";
import { Faq } from "@/components/content/Faq";
import { clipPhrase, clipText, ModelTable, priceText } from "@/components/content/ModelTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { Page } from "@/components/layout/Page";
import { editorRows, GUIDE_MODELS, imageRows, motionRows, videoRows } from "@/lib/model-guides";
import { card } from "../meta";
import { formatPriceDate } from "../clip-prices";
import { loadLiveCatalog } from "../live-catalog";

/** Prerendered once per build: the prices are the build's. */
export const dynamic = "force-static";

const PATH = "/fal";
const TITLE = "FAL_KEY: use your fal API key without writing code";
const DESCRIPTION =
  "What FAL_KEY is, where to get one, and how to use the same key without code: paste it into higgsfree and run Kling 4.5, Seedance 2.5, Nano Banana Pro, FLUX and more at fal's own prices. Free and open source.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  ...card({ url: PATH, title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};


export default async function FalPage() {
  const live = await loadLiveCatalog();
  const builtOn = new Date();
  const videos = videoRows("fal", live.video, builtOn) ?? [];
  const images = imageRows("fal", live.image) ?? [];
  const falOnly = [...videos, ...images].filter((r) => r.providers.length === 1).map((r) => r.name);
  const editors = editorRows(live.video, 5, builtOn).filter((e) => e.prices.some((p) => p.provider === "fal"));
  const motion = motionRows(10, builtOn);
  const row = (id: string) => videos.find((r) => r.id === id);
  const std = row(GUIDE_MODELS.klingStd);
  const pro = row(GUIDE_MODELS.klingPro);

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          higgsfree gives your fal key, the one fal&apos;s code libraries read as <code className="text-mono">FAL_KEY</code>, a normal interface: paste it once,
          pick a model, write a prompt and press Generate. It&apos;s free and open source, runs in your browser, and sends each request from your browser
          straight to fal, which bills it at its own price. higgsfree adds nothing on top.
        </P>
        <P>
          Your fal key runs {videos.length} of higgsfree&apos;s video models and {images.length} of its image models, plus {editors.length} video editors and
          Kling 3.0 Motion Control.{falOnly.length > 0 ? ` Some run only on fal here: ${falOnly.join(", ")}.` : ""}
        </P>

        <H2>Turn a photo into a video with Kling on fal</H2>
        <List>
          <li>
            <Strong>Get a key.</Strong> Create one at <TextLink href="https://fal.ai/dashboard/keys">fal.ai/dashboard/keys</TextLink> and add credits to your fal
            account.
          </li>
          <li>
            <Strong>Paste it into higgsfree.</Strong> Open <TextLink href="/">higgsfree.com</TextLink>, press <Strong>Add key</Strong> at the top of the
            page, and paste it under fal. The key stays in this browser and is sent only to fal.
          </li>
          <li>
            <Strong>Pick Kling and add your photo.</Strong> In the video studio, pick Kling 3.0 Standard, Kling 3.0 Pro or Kling 4.0, then add your photo as the
            first frame.
          </li>
          <li>
            <Strong>Describe the motion and generate.</Strong> Say what should happen and how the camera moves, choose the length, and press Generate. The price
            shows before you press it.
          </li>
        </List>
        {std && pro ? (
          <P>
            On fal, {clipPhrase(std.clip)} costs {priceText(std.usd)} with Kling 3.0 Standard and {priceText(pro.usd)} with Kling 3.0 Pro. If you add keys
            from other providers too, each run goes to the cheapest one that offers the model, or to the one you pick.
          </P>
        ) : null}

        <H2>What is FAL_KEY?</H2>
        <P>
          <code className="text-mono">FAL_KEY</code> is the environment variable fal&apos;s own code libraries read your API key from. fal&apos;s quick start
          sets it with <code className="text-mono">{'export FAL_KEY="your key"'}</code> before calling a model from Python or JavaScript, and every request
          then carries the key in one header: <code className="text-mono">{"Authorization: Key <your key>"}</code>.
        </P>
        <P>
          higgsfree takes the same key without the variable: there is nothing to install or export. Paste the key under fal in <Strong>Add key</Strong>. It
          stays in this browser and goes out in that same header, only to fal&apos;s own hosts (fal.run, queue.fal.run, rest.fal.ai and api.fal.ai).
        </P>
        <List>
          <li>
            <Strong>Where to get one.</Strong> Create a key at <TextLink href="https://fal.ai/dashboard/keys">fal.ai/dashboard/keys</TextLink>. fal also lets
            you give it an expiry date or limit it to a list of models when you create it.
          </li>
          <li>
            <Strong>Which kind.</Strong> fal&apos;s <code className="text-mono">API</code> preset is enough to run every model here: it submits model requests
            and uploads files. Older keys with the legacy API scope work too.
          </li>
          <li>
            <Strong>Your balance.</Strong> higgsfree shows your fal balance next to the key when the key may read billing. When it can&apos;t, every model still
            runs; higgsfree says the key can&apos;t read the balance instead of showing it.
          </li>
        </List>

        <H2>Video models on a fal key</H2>
        <ModelTable head={["Model", "Example clip", "On fal"]} rows={videos.map((r) => ({ key: r.id, cells: [r.name, clipText(r.clip), priceText(r.usd)] }))} />
        <Note>
          fal&apos;s price for each example clip, from the price list higgsfree uses, when this page was built on {formatPriceDate(builtOn)}. The composer shows
          the exact price for your settings.
        </Note>

        <H2>Image models on a fal key</H2>
        <ModelTable
          head={["Model", "Image", "On fal"]}
          rows={images.map((r) => ({ key: r.id, cells: [r.name, `${r.size}, square`, priceText(r.usd, { fine: true })] }))}
        />
        <Note>
          fal&apos;s price for one image with no reference images. &ldquo;Not listed&rdquo; means higgsfree has no per-image price for it to show before you
          generate.
        </Note>

        <H2>Editing clips and motion control</H2>
        <P>
          {editors.length > 0 ? (
            <>
              With a fal key you can change what&apos;s in a clip with {editors.map((e) => e.name).join(", ")}: see{" "}
              <TextLink href="/video-editing">editing a video with a prompt</TextLink>.{" "}
            </>
          ) : null}
          {motion.length > 0 ? (
            <>
              And {motion.map((m) => m.name).join(" and ")} make the person in a photo move like a reference video: see{" "}
              <TextLink href="/motion-control">making a photo move like a reference video</TextLink>.
            </>
          ) : null}
        </P>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "Do I need to write code to use my fal key?",
              a: <p>No. Paste the key into higgsfree and use the image and video studios. Nothing to install: it runs in your browser.</p>,
            },
            {
              q: "How do I turn a photo into a short video with Kling using a fal API key?",
              a: (
                <p>
                  Add your fal key in higgsfree, open the video studio, pick Kling 3.0 or Kling 4.0, add the photo as the first frame, describe the motion and
                  press Generate.{std ? ` ${clipPhrase(std.clip, "Kling 3.0 Standard").replace(/^a/, "A")} costs ${priceText(std.usd)} on fal.` : ""}
                </p>
              ),
            },
            {
              q: "Do I need to set FAL_KEY to use higgsfree?",
              a: (
                <p>
                  No. FAL_KEY is the variable fal&apos;s code libraries read; higgsfree has no variable to set. Paste the same key under fal in Add key and it&apos;s
                  kept in your browser.
                </p>
              ),
            },
            {
              q: "Does higgsfree charge anything on top of fal?",
              a: <p>No. higgsfree is free and has no accounts or plans. fal bills each run to your fal balance at its own price.</p>,
            },
            {
              q: "Can I use fal and OpenRouter keys together?",
              a: (
                <p>
                  Yes. Add both, and each run goes to the cheapest provider you have a key for that offers the model; you can also pick one by hand. See{" "}
                  <TextLink href="/openrouter">using your OpenRouter credits</TextLink>.
                </p>
              ),
            },
            {
              q: "Where does my fal key go?",
              a: (
                <p>
                  It&apos;s stored in your browser and sent only to fal. Your images and videos stay in your browser&apos;s storage, and you can export them as a
                  zip. See <TextLink href="https://github.com/l-portet/higgsfree/blob/main/SECURITY.md">SECURITY.md</TextLink> for what the hosted site can see.
                </p>
              ),
            },
          ]}
        />
        <GuideFooter page={PATH} />
      </Article>
    </Page>
  );
}
