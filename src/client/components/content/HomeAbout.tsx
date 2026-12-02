import { FAL_PRICES } from "@shared/fal-prices";
import { IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import { cellPrice, columnRange, findTable, type ClipPrices } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { Faq } from "./Faq";
import { Article, H2, Note, P, TextLink } from "./Prose";

const range = (r: { min: number; max: number } | undefined): string => (r ? `${formatUsd(r.min)} to ${formatUsd(r.max)}` : "a price that varies");

/** fal's flat per-second rate for an endpoint, when it has one ("$0.168"). */
function falPerSecond(endpoint: string): string | undefined {
  const p = FAL_PRICES[endpoint];
  return p?.unit === "second" && typeof p.usd === "number" ? `$${p.usd.toLocaleString("en-US", { maximumFractionDigits: 3 })}` : undefined;
}

/**
 * What higgsfree is, in plain text, under the home page's feed. The feed itself renders in the browser (it reads
 * the library out of IndexedDB), so without this the prerendered page holds no text at all. Same HTML for every
 * visitor; the answers sit in closed `<details>`.
 */
export function HomeAbout({ prices }: { prices: ClipPrices }) {
  const veo = findTable(prices.tables, "veo");
  const kling = findTable(prices.tables, "kling");
  const seedance = findTable(prices.tables, "seedance");
  const fastOnOpenRouter = cellPrice(veo, "fast-720", "openrouter");
  // Counted like the README: upscalers and hidden entries aside.
  const imageModels = IMAGE_MODELS.filter((m) => !m.caps.upscale).length;
  const videoModels = VIDEO_MODELS.filter((m) => !m.caps.upscale && !m.hidden);
  const videoEditors = videoModels.filter((m) => m.caps.videoEdit).length;
  const motionPro = falPerSecond("fal-ai/kling-video/v3/pro/motion-control");
  const motionStd = falPerSecond("fal-ai/kling-video/v3/standard/motion-control");

  return (
    <section aria-labelledby="about-higgsfree" className="mx-auto mt-40 w-full max-w-[1400px] px-4 sm:px-6">
      <Article className="border-t border-border pt-10">
        <H2 id="about-higgsfree" className="mt-0">
          What is higgsfree?
        </H2>
        <P>
          higgsfree is a free, open-source AI image and video studio that runs in your browser. It runs models like Veo 3.1, Kling 3.0, Seedance 2.5 and Nano Banana
          Pro on your own keys from OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance or Replicate. You pay the provider for each run at its own price: no
          account, no subscription, no markup.
        </P>
        <P>
          It covers {imageModels} image models and {videoModels.length} video models ({videoEditors} of them video editors): text and image to video,
          first and last frames, native audio, editing a clip in plain words, and making a photo move like a reference video. Your keys stay in this browser,
          your library in its storage, and you can export everything as a zip.
        </P>
        <P>higgsfree is an independent project, not affiliated with Higgsfield.</P>
        <Note>
          <TextLink href="/pay-per-clip">What one AI video clip costs, with no subscription</TextLink>
          {" · "}
          <TextLink href="/higgsfield-alternative">An open-source Higgsfield alternative</TextLink>
          {" · "}
          <TextLink href="https://github.com/l-portet/higgsfree">Source on GitHub</TextLink>
        </Note>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "What is higgsfree?",
              a: (
                <p>
                  A free, open-source studio for AI images and video that runs in your browser on your own API keys. One OpenRouter key covers many models;
                  fal, kie.ai, APIMart, Revana, ByteDance and Replicate keys add more, and cheaper routes for some.
                </p>
              ),
            },
            {
              q: "How much does higgsfree cost?",
              a: (
                <>
                  <p>
                    Nothing. You pay the model provider for each image or clip at its list price, and higgsfree adds nothing.
                    {fastOnOpenRouter !== undefined ? ` For example, an 8-second Veo 3.1 Fast clip at 720p with sound costs ${formatUsd(fastOnOpenRouter)} on OpenRouter.` : ""}{" "}
                    A 5-second Kling 3.0 Standard clip at 720p without sound costs {range(columnRange(kling, "std-silent"))}, and a 5-second Seedance 2.5 clip at
                    720p with sound {range(columnRange(seedance, "720"))}, depending on the provider.
                  </p>
                  <p>
                    The price shows before you press Generate, and each run goes to the cheapest provider you have a key for.{" "}
                    <TextLink href="/pay-per-clip">Every provider&apos;s price</TextLink>.
                  </p>
                </>
              ),
            },
            {
              q: "Do I need an account or a subscription?",
              a: (
                <p>
                  No account with higgsfree, and no subscription. You need an account and a key with at least one provider (OpenRouter is the simplest: one key for
                  many models), and you top up its balance.
                </p>
              ),
            },
            {
              q: "Does higgsfree support Kling 3.0 Motion Control?",
              a: (
                <p>
                  Yes, with a fal key. Give it a photo of a character and a reference video, and the character moves like the video, for as long as the video.
                  {motionPro && motionStd ? ` On fal it costs ${motionPro} a second (Pro) or ${motionStd} a second (Standard).` : ""}
                </p>
              ),
            },
            {
              q: "How is higgsfree different from Higgsfield?",
              a: (
                <p>
                  Higgsfield is a subscription service with its own models and tools, and credits that expire each cycle. higgsfree is open source, has no plans or
                  credits, and runs other providers&apos; models on your own keys at their prices. It&apos;s not affiliated with Higgsfield.{" "}
                  <TextLink href="/higgsfield-alternative">The full comparison</TextLink>.
                </p>
              ),
            },
            {
              q: "Is higgsfree good for making AI videos without a subscription?",
              a: (
                <p>
                  Yes, that&apos;s what it&apos;s for. Add a provider key, pick a model (Veo 3.1, Kling 3.0, Seedance 2.5, Wan, MiniMax and more), and pay per clip.
                  It suits people who make a few clips a month and don&apos;t want credits expiring. If you generate all day, a plan with unlimited generations may
                  cost less.
                </p>
              ),
            },
            {
              q: "Where do my keys and videos go?",
              a: (
                <>
                  <p>
                    Your keys are stored in this browser and sent only to their provider. Your library (every image and clip) stays in this browser&apos;s storage,
                    and you can export it as a zip.
                  </p>
                  <p>
                    Two exceptions: ByteDance&apos;s and Replicate&apos;s APIs refuse browser calls, so those requests pass through higgsfree&apos;s server, which
                    forwards them and keeps nothing. And the hosted site loads Google Analytics and Microsoft Clarity, which records sessions, including on-screen
                    text it doesn&apos;t mask, such as saved prompts. Run your own copy to avoid both; see{" "}
                    <TextLink href="https://github.com/l-portet/higgsfree/blob/main/SECURITY.md">SECURITY.md</TextLink>.
                  </p>
                </>
              ),
            },
            {
              q: "Can I host it myself?",
              a: (
                <p>
                  Yes. It&apos;s a normal Next.js app: one click on Vercel, <code className="text-mono">pnpm build && pnpm start</code> on any Node host, or Docker.
                  The license is Beerware.
                </p>
              ),
            },
          ]}
        />
      </Article>
    </section>
  );
}
