import { FAL_PRICES } from "@shared/fal-prices";
import { cellPrice, columnRange, findTable, type ClipPrices } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { HIGGSFIELD_FREE_PLAN, HIGGSFIELD_PLANS } from "@/lib/higgsfield";
import { AboutSection, FAQ_ACCOUNT, FAQ_HIGGSFIELD, FAQ_SELF_HOST, faqKeysAndData, GuideLinks, modelCounts, priceRange, SameNameNote } from "./About";
import { Faq } from "./Faq";
import { H2, Note, P, TextLink } from "./Prose";

/** fal's flat per-second rate for an endpoint, when it has one ("$0.168"). */
function falPerSecond(endpoint: string): string | undefined {
  const p = FAL_PRICES[endpoint];
  return p?.unit === "second" && typeof p.usd === "number" ? `$${p.usd.toLocaleString("en-US", { maximumFractionDigits: 3 })}` : undefined;
}

/** What higgsfree is, in plain text, under the home page's (video) feed. The answers sit in closed `<details>`. */
export function HomeAbout({ prices }: { prices: ClipPrices }) {
  const veo = findTable(prices.tables, "veo");
  const kling = findTable(prices.tables, "kling");
  const seedance = findTable(prices.tables, "seedance");
  const fastOnOpenRouter = cellPrice(veo, "fast-720", "openrouter");
  const counts = modelCounts();
  const starter = HIGGSFIELD_PLANS[0]!;
  const seedance720 = columnRange(seedance, "720");
  const motionPro = falPerSecond("fal-ai/kling-video/v3/pro/motion-control");
  const motionStd = falPerSecond("fal-ai/kling-video/v3/standard/motion-control");

  return (
    <AboutSection id="about-higgsfree" title="What is higgsfree?">
      <P>
        higgsfree is a free, open-source AI image and video studio that runs in your browser. It runs models like Veo 3.1, Kling 3.0, Seedance 2.5 and Nano Banana
        Pro on your own keys from OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance, Replicate or Wivy. You pay the provider for each run at its own
        price: no account, no subscription, no markup.
      </P>
      <P>
        It covers {counts.image} image models and {counts.video} video models ({counts.videoEditors} of them video editors): text and image to video, first and
        last frames, native audio, editing a clip in plain words, and making a photo move like a reference video. Your keys stay in this browser, your library
        in its storage, and you can export everything as a zip.
      </P>
      <P>higgsfree is an independent project, not affiliated with Higgsfield.</P>
      <SameNameNote />
      <Note>
        <TextLink href="/pay-per-clip">What one AI video clip costs, with no subscription</TextLink>
        {" · "}
        <TextLink href="/image">AI image generation</TextLink>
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
            q: "What is higgsfree?",
            a: (
              <p>
                A free, open-source studio for AI images and video that runs in your browser on your own API keys. One OpenRouter key covers many models; fal,
                kie.ai, APIMart, Revana, ByteDance, Replicate and Wivy keys add more, and cheaper routes for some.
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
                  A 5-second Kling 3.0 Standard clip at 720p without sound costs {priceRange(columnRange(kling, "std-silent"))}, and a 5-second Seedance 2.5 clip at
                  720p with sound {priceRange(seedance720)}, depending on the provider.
                </p>
                <p>
                  The price shows before you press Generate, and each run goes to the cheapest provider you have a key for.{" "}
                  <TextLink href="/pay-per-clip">Every provider&apos;s price</TextLink>.
                </p>
              </>
            ),
          },
          FAQ_ACCOUNT,
          {
            q: "Does higgsfree support Kling 3.0 Motion Control?",
            a: (
              <p>
                Yes, with a fal key. Give it a photo of a character and a reference video, and the character moves like the video, for as long as the video.
                {motionPro && motionStd ? ` On fal it costs ${motionPro} a second (Pro) or ${motionStd} a second (Standard).` : ""}{" "}
                <TextLink href="/motion-control">How to do it</TextLink>.
              </p>
            ),
          },
          {
            // "higgsfield free" reaches this page, not the comparison. Only the figures that survive Higgsfield's repricing.
            q: "Is Higgsfield free?",
            a: (
              <>
                <p>
                  Partly. Higgsfield AI has {HIGGSFIELD_FREE_PLAN}. Its paid plans start with {starter.plan}, ${starter.monthly} a month for{" "}
                  {starter.credits.toLocaleString("en-US")} credits (US price).
                </p>
                <p>
                  higgsfree is a separate, independent studio, not a free version of Higgsfield. The studio itself is free and open source, with no plans, and
                  you pay only the provider whose key you use
                  {seedance720 ? `: a 5-second Seedance 2.5 clip at 720p with sound costs ${priceRange(seedance720)}, depending on the provider` : ""}.{" "}
                  <TextLink href="/higgsfield-alternative">higgsfree and Higgsfield side by side</TextLink>.
                </p>
              </>
            ),
          },
          FAQ_HIGGSFIELD,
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
          faqKeysAndData("videos"),
          FAQ_SELF_HOST,
        ]}
      />
    </AboutSection>
  );
}
