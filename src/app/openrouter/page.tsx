import type { Metadata } from "next";
import { findImageModel } from "@shared/models";
import { FAQ_SELF_HOST, GuideFooter } from "@/components/content/About";
import { Faq } from "@/components/content/Faq";
import { clipPhrase, clipText, ModelTable, priceText } from "@/components/content/ModelTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { Page } from "@/components/layout/Page";
import { HIGGSFIELD_API_DATE, HIGGSFIELD_API_URL } from "@/lib/higgsfield";
import { editorRows, exampleNames, GUIDE_EXAMPLES, GUIDE_MODELS, imageRows, videoRows } from "@/lib/model-guides";
import { PREVIEW_IMAGE_MODEL, PROMPT_EDITOR_MODEL, RECREATE_MODEL } from "@/lib/prompt-editor";
import { card } from "../meta";
import { formatPriceDate } from "../clip-prices";
import { loadLiveCatalog } from "../live-catalog";

/** Prerendered once per build: the model lists and prices follow OpenRouter's catalogs as the build read them. */
export const dynamic = "force-static";

const PATH = "/openrouter";
const TITLE = "Use your OpenRouter credits to make AI images and videos, without code";
const DESCRIPTION =
  "higgsfree is a free, open-source studio that runs image and video models on your OpenRouter key, in your browser: Nano Banana Pro, GPT-5.4 Image 2, Seedream 5.5, Veo 3.1, Seedance 2.5 and more, billed to your OpenRouter balance at OpenRouter's prices.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  ...card({ url: PATH, title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

export default async function OpenRouterPage() {
  const live = await loadLiveCatalog();
  const builtOn = new Date();
  const images = imageRows("openrouter", live.image);
  const videos = videoRows("openrouter", live.video, builtOn);
  const editors = editorRows(live.video, 5, builtOn).filter((e) => e.prices.some((p) => p.provider === "openrouter"));
  const kling = videos?.some((v) => v.id.startsWith("kwaivgi/kling")) ?? true;
  const nbp = findImageModel(GUIDE_MODELS.nanoBananaPro);
  const nbpPrice = images?.find((r) => r.id === GUIDE_MODELS.nanoBananaPro)?.usd;
  const veoFast = videos?.find((r) => r.id === GUIDE_MODELS.veoFast);
  const imageExamples = exampleNames(images ?? [], GUIDE_EXAMPLES.image).join(", ");
  const videoExamples = exampleNames(videos ?? [], GUIDE_EXAMPLES.video).join(", ");
  /** Said only when both catalogs were read and neither lists a model of Higgsfield's. */
  const noHiggsfield = !!live.image && !!live.video && ![...live.image, ...live.video].some((m) => m.id.startsWith("higgsfield"));

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          Yes, you can. higgsfree is a free, open-source studio that runs in your browser: paste your OpenRouter key once, then make images and videos from a
          normal interface, with no code. Each run is billed to your OpenRouter balance at OpenRouter&apos;s own price, and higgsfree adds nothing on top.
        </P>
        {images && videos ? (
          <P>
            Today your key runs {images.length} of higgsfree&apos;s image models ({imageExamples} and more) and {videos.length} of its video models (
            {videoExamples} and more){editors.length > 0 ? `, plus ${editors.map((e) => e.name).join(" and ")} for editing clips` : ""}. The model picker
            also lists newer models from OpenRouter&apos;s catalog as they appear.
          </P>
        ) : null}

        <H2>How to start</H2>
        <List>
          <li>
            <Strong>Get a key.</Strong> Create one at <TextLink href="https://openrouter.ai/keys">openrouter.ai/keys</TextLink> and add credits to your OpenRouter
            account.
          </li>
          <li>
            <Strong>Paste it into higgsfree.</Strong> Open <TextLink href="/">higgsfree.com</TextLink>, press <Strong>Add key</Strong> at the top of the
            page, and paste it under OpenRouter. The key stays in this browser and is sent only to OpenRouter.
          </li>
          <li>
            <Strong>Pick a model and generate.</Strong> Open the <TextLink href="/image">image studio</TextLink> or the <TextLink href="/">video studio</TextLink>,
            pick a model, describe what you want, and attach images if you like. The price shows before you press Generate, and your balance shows on the key
            button.
          </li>
        </List>

        <H2>Image models on an OpenRouter key</H2>
        {images ? (
          <>
            <ModelTable
              head={["Model", "Image", "On OpenRouter"]}
              rows={images.map((r) => ({ key: r.id, cells: [r.name, `${r.size}, square`, priceText(r.usd, { fine: true })] }))}
            />
            <Note>
              OpenRouter&apos;s price for one image with no reference images, as listed when this page was built on {formatPriceDate(builtOn)}. &ldquo;Not
              listed&rdquo; means OpenRouter publishes no per-image price that higgsfree can show before you generate.
            </Note>
          </>
        ) : (
          <P>OpenRouter&apos;s image catalog couldn&apos;t be read when this page was built. The model picker in the app shows the current list.</P>
        )}

        <H2>Video models on an OpenRouter key</H2>
        {videos ? (
          <>
            <ModelTable
              head={["Model", "Example clip", "On OpenRouter"]}
              rows={videos.map((r) => ({ key: r.id, cells: [r.name, clipText(r.clip), priceText(r.usd)] }))}
            />
            <Note>
              OpenRouter&apos;s price for each example clip, as listed when this page was built on {formatPriceDate(builtOn)}. Longer clips, higher resolutions
              and sound cost more; the composer shows the exact price for your settings.
            </Note>
          </>
        ) : (
          <P>OpenRouter&apos;s video catalog couldn&apos;t be read when this page was built. The model picker in the app shows the current list.</P>
        )}
        {kling ? null : (
          <P>
            Kling isn&apos;t in OpenRouter&apos;s catalog today. Kling 3.0 and Kling 4.0 run on a fal, kie.ai, APIMart or Replicate key, and Kling&apos;s motion
            control on a fal key: see <TextLink href="/fal">using a fal key</TextLink> and{" "}
            <TextLink href="/motion-control">making a photo move like a reference video</TextLink>.
          </P>
        )}
        {editors.length > 0 ? (
          <P>
            To change something in a clip you already have, {editors.map((e) => e.name).join(" and ")} run on an OpenRouter key too: see{" "}
            <TextLink href="/video-editing">editing a video with a prompt</TextLink>.
          </P>
        ) : null}

        <H2>The prompt tools run on it too</H2>
        <P>
          In the video studio, the AI Prompt Editor uses your OpenRouter key to rewrite a prompt with {PROMPT_EDITOR_MODEL.name}, preview a shot as six frames
          in one picture with {PREVIEW_IMAGE_MODEL.name}, or watch a clip you drop in and write the prompt that recreates it with {RECREATE_MODEL.name}. Each
          shows what it costs.
        </P>

        <H2>Can you use an OpenRouter key with Higgsfield?</H2>
        <P>
          Higgsfield&apos;s help page and API docs describe no way to. Its studio runs on a Higgsfield account and plan. Its API, for developers, runs on
          a Higgsfield API key and a separate prepaid balance.
          {noHiggsfield ? " OpenRouter's image and video catalogs list no Higgsfield models either." : ""}
        </P>
        <P>
          If you have OpenRouter credits and want that kind of studio, higgsfree is an independent, open-source one that takes your OpenRouter key
          {videoExamples ? `, with ${videoExamples} and more` : ""}. It doesn&apos;t have Higgsfield&apos;s own models and tools, such as Soul and Cinema. See{" "}
          <TextLink href="/higgsfield-alternative">how higgsfree compares with Higgsfield</TextLink>.
        </P>
        <Note>
          From Higgsfield&apos;s <TextLink href={HIGGSFIELD_API_URL}>help page on its API</TextLink> and its API docs, read {HIGGSFIELD_API_DATE}. higgsfree
          is not affiliated with Higgsfield or OpenRouter.
        </Note>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "Can I use OpenRouter credits to make videos?",
              a: (
                <p>
                  Yes. Video runs are billed to the same OpenRouter balance as everything else, and higgsfree runs them from your key
                  {videoExamples ? `: ${videoExamples} and more` : ""}.
                  {veoFast && typeof veoFast.usd === "number" ? ` For example, ${clipPhrase(veoFast.clip, "Veo 3.1 Fast")} costs ${priceText(veoFast.usd)}.` : ""}
                </p>
              ),
            },
            {
              q: "How do I use Nano Banana Pro with my own OpenRouter key?",
              a: (
                <p>
                  Add your key in higgsfree, open the image studio and pick Nano Banana Pro. Describe the image, attach up to {nbp?.caps.maxReferenceImages ?? 0}{" "}
                  reference images if you want to edit or combine pictures, choose {nbp?.sizes.join(", ") ?? "a size"}, and press Generate.
                  {typeof nbpPrice === "number" ? ` A 1K image costs ${priceText(nbpPrice, { fine: true })} on OpenRouter.` : ""}
                </p>
              ),
            },
            {
              q: "Does higgsfree charge anything on top of OpenRouter?",
              a: <p>No. higgsfree is free and has no accounts or plans. OpenRouter bills each run to your balance at its own price.</p>,
            },
            {
              q: "Where does my OpenRouter key go?",
              a: (
                <p>
                  It&apos;s stored in your browser and sent only to OpenRouter: requests go from your browser straight to openrouter.ai. Your images and videos
                  stay in your browser&apos;s storage, and you can export them as a zip. See{" "}
                  <TextLink href="https://github.com/l-portet/higgsfree/blob/main/SECURITY.md">SECURITY.md</TextLink> for what the hosted site can see.
                </p>
              ),
            },
            FAQ_SELF_HOST,
          ]}
        />
        <GuideFooter page={PATH} />
      </Article>
    </Page>
  );
}
