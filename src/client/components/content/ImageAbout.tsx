import { findImageModel } from "@shared/models";
import type { ImageSize } from "@shared/types";
import { imagePriceRange, imagePrices, imageUnpriced } from "@/lib/image-prices";
import { PROVIDER_NAME } from "@/lib/providers";
import { AboutSection, FAQ_ACCOUNT, FAQ_HIGGSFIELD, FAQ_SELF_HOST, faqKeysAndData, GuideLinks, modelCounts } from "./About";
import { Faq } from "./Faq";
import { H2, Note, P, TextLink } from "./Prose";

/** The models the copy names, by id, so a rename in the catalog flows through. A test checks every id exists. */
export const IMAGE_ABOUT_MODELS = {
  nanoBanana3: "google/gemini-nano-banana-3",
  nanoBananaPro: "google/gemini-3-pro-image",
  nanoBanana2: "google/gemini-3.1-flash-image",
  gpt54: "openai/gpt-5.4-image-2",
  seedream: "bytedance-seed/seedream-5-5",
  krea: "krea/krea-2-large",
  klingImage: "fal/kling-image-v4",
  kontext: "fal/flux-kontext-pro",
  ideogram: "fal/ideogram-4.6",
  gptImage26: "openai/gpt-image-2.6",
  gptImage26Economy: "openai/gpt-image-2.6-economy",
  schnell: "fal/flux-schnell",
} as const;

const name = (id: string): string => findImageModel(id)?.name ?? id;

/** Image prices are often fractions of a cent: keep up to three decimals ("$0.015", "$0.134", "$0.15"). */
const usd = (v: number): string => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}`;
const range = (r: { min: number; max: number } | undefined): string => (r ? `${usd(r.min)} to ${usd(r.max)}` : "a price that varies");

/** "Nano Banana Pro, Nano Banana 2 and Seedream 5.5". */
function list(ids: string[]): string {
  return join(ids.map(name));
}

/** The cheapest price for a model at `size`, and which providers charge it ("$0.003 on fal or Replicate"). */
function cheapest(id: string, size: ImageSize = "1K"): string | undefined {
  const prices = imagePrices(id, size);
  if (prices.length === 0) return undefined;
  const low = Math.min(...prices.map((p) => p.usd));
  const at = prices.filter((p) => p.usd - low < 0.0005).map((p) => PROVIDER_NAME[p.provider]);
  return `${usd(low)} on ${at.join(" or ")}`;
}

/** "a, b and c" (or "a or b"). */
function join(items: string[], word = "and"): string {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}` : (items[0] ?? "");
}

/**
 * What one Nano Banana 3 image costs, per size, from the composer's own quotes: the providers that list a price per
 * image, the ones that list none (fal and APIMart bill it by the token), and OpenRouter's figure counting the image only
 * (Google bills input and thinking tokens on top; see its entry in `models.ts`).
 */
function NanoBanana3Price({ id }: { id: string }) {
  const model = findImageModel(id);
  if (!model) return null;
  const sizes = model.sizes.filter((s) => imagePriceRange(id, s));
  if (sizes.length === 0) return <p>No provider lists a price per image for {model.name}, so higgsfree shows no price before you generate.</p>;
  const priced = imagePrices(id, sizes[0]!).map((p) => p.provider);
  const unpriced = imageUnpriced(id, sizes[0]!);
  const refs = model.caps.maxReferenceImages;
  return (
    <>
      <p>
        It depends on the size and the provider. A square {model.name} image costs{" "}
        {join(sizes.map((s) => `${range(imagePriceRange(id, s))} at ${s}`), "and")}, on {join(priced.map((p) => PROVIDER_NAME[p]))}. The lowest is{" "}
        {join(sizes.map((s) => `${cheapest(id, s)} at ${s}`), "and")}.
      </p>
      {unpriced.length > 0 ? (
        <p>
          It also runs on {join(unpriced.map((p) => PROVIDER_NAME[p]))}, which {unpriced.length > 1 ? "list" : "lists"} no price per image for it, so higgsfree
          shows no price there before you generate.
        </p>
      ) : null}
      {priced.includes("openrouter") ? (
        <p>
          OpenRouter&apos;s figure counts the image only: Google also bills the prompt, any reference images and the model&apos;s thinking, so a run there can
          cost more.
        </p>
      ) : null}
      <p>
        Describe an image{refs > 0 ? `, or attach up to ${refs} reference images to edit or combine,` : ""} pick a size up to {model.sizes.at(-1)}, and the
        price shows before you press Generate.
      </p>
    </>
  );
}

/** What the image studio is, in plain text, under the `/image` feed. The answers sit in closed `<details>`. */
export function ImageAbout() {
  const m = IMAGE_ABOUT_MODELS;
  const counts = modelCounts();
  const named = [m.nanoBanana3, m.nanoBananaPro, m.nanoBanana2, m.gpt54, m.seedream, m.krea];
  const maxRefs = findImageModel(m.nanoBananaPro)?.caps.maxReferenceImages ?? 0;
  const schnell = cheapest(m.schnell);

  return (
    <AboutSection id="about-higgsfree-image" title="AI image generation on your own API keys">
      <P>
        higgsfree makes and edits images with {named.map(name).join(", ")} and {counts.image - named.length} more models, on your own keys from OpenRouter, fal, kie.ai,
        APIMart, Revana or Replicate. You pay the provider for each image at its own price: a 1K {name(m.nanoBananaPro)} image costs{" "}
        {range(imagePriceRange(m.nanoBananaPro, "1K"))}, depending on the provider. No account, no subscription, no markup.
      </P>
      <P>
        Describe an image, or attach reference images to edit or restyle one. Make up to four at a time, from 1K to 4K where the model offers it, upscale a
        result, or press Animate on any image to turn it into a video. Your keys stay in this browser, your library in its storage, and you can export
        everything as a zip.
      </P>
      <P>higgsfree is free, open source and independent, not affiliated with Higgsfield.</P>
      <Note>
        <TextLink href="/">The video studio</TextLink>
        {" · "}
        <TextLink href="/pay-per-clip">What one AI video clip costs</TextLink>
        {" · "}
        <TextLink href="/higgsfield-alternative">An open-source Higgsfield alternative</TextLink>
        {" · "}
        <TextLink href="/krea-alternative">A Krea alternative with no monthly plan</TextLink>
        {" · "}
        <TextLink href="/openart-alternative">An OpenArt alternative without a subscription</TextLink>
        {" · "}
        <TextLink href="https://github.com/l-portet/higgsfree">Source on GitHub</TextLink>
      </Note>
      <GuideLinks />

      <H2>Questions</H2>
      <Faq
        items={[
          {
            q: "How much does an AI image cost on higgsfree?",
            a: (
              <>
                <p>
                  higgsfree itself is free; you pay the provider for each image at its list price. A 1K {name(m.nanoBananaPro)} image costs{" "}
                  {range(imagePriceRange(m.nanoBananaPro, "1K"))}, a 1K {name(m.nanoBanana2)} image {range(imagePriceRange(m.nanoBanana2, "1K"))}, and a
                  2K {name(m.seedream)} image {range(imagePriceRange(m.seedream, "2K"))}, depending on the provider.
                  {schnell ? ` The cheapest models cost under a cent: ${name(m.schnell)} is ${schnell}.` : ""}
                </p>
                <p>The price shows before you press Generate, and each image goes to the cheapest provider you have a key for.</p>
              </>
            ),
          },
          {
            q: `How much does ${name(m.nanoBanana3)} cost per image?`,
            a: <NanoBanana3Price id={m.nanoBanana3} />,
          },
          {
            q: "Which image models does higgsfree have?",
            a: (
              <p>
                {counts.image} of them, including {list([...named, m.klingImage, m.kontext, m.ideogram])}. Many run on an OpenRouter key. {name(m.klingImage)},{" "}
                {name(m.kontext)}, {name(m.ideogram)} and other fal models need a fal key; {name(m.gptImage26)} runs on APIMart, and{" "}
                {name(m.gptImage26Economy)} on kie.ai.
              </p>
            ),
          },
          {
            q: "Can I edit a photo or use reference images?",
            a: (
              <p>
                Yes. Attach images to the prompt and describe the change: restyle it, swap a detail, or combine several references into one picture. How many
                references a model takes depends on the model{maxRefs > 0 ? ` (${name(m.nanoBananaPro)} takes up to ${maxRefs})` : ""}.
              </p>
            ),
          },
          {
            q: "Can I turn an image into a video?",
            a: <p>Yes. Press Animate on any image and the video studio opens with it as the first frame; pick a model, describe the motion and generate.</p>,
          },
          FAQ_ACCOUNT,
          faqKeysAndData("images"),
          FAQ_HIGGSFIELD,
          FAQ_SELF_HOST,
        ]}
      />
    </AboutSection>
  );
}
