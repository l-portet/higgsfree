import type { Metadata } from "next";
import { findVideoModel, MOTION_VIDEO_LIMITS } from "@shared/models";
import { GuideFooter } from "@/components/content/About";
import { Faq } from "@/components/content/Faq";
import { ModelTable, priceText } from "@/components/content/ModelTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { Page } from "@/components/layout/Page";
import { motionRows } from "@/lib/model-guides";
import { modelProviders, PROVIDER_NAME } from "@/lib/providers";
import { card } from "../meta";
import { formatPriceDate } from "../clip-prices";

/** Prerendered once per build: the prices are the build's. */
export const dynamic = "force-static";

const PATH = "/motion-control";
const TITLE = "Make a photo move like a reference video, with Kling 3.0 Motion Control";
const DESCRIPTION =
  "Give Kling 3.0 Motion Control a photo of a person and a reference video, and the person moves exactly like the video, for as long as it runs. higgsfree runs it on your own fal key, priced per second, with no subscription.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  ...card({ url: PATH, title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

/** The example reference video the prices are for. */
const SECONDS = 10;

export default function MotionControlPage() {
  const builtOn = new Date();
  const rows = motionRows(SECONDS, builtOn);
  const providers = [...new Set(rows.flatMap((r) => modelProviders(findVideoModel(r.id)!)))];
  const keyName = providers.map((p) => PROVIDER_NAME[p]).join(" or ");
  const { minSec, maxSec } = MOTION_VIDEO_LIMITS;
  const perSecond = (usd: number | "unpriced"): string => (typeof usd === "number" ? priceText(usd / SECONDS, { fine: true }) : "Not listed");
  const priced = rows.filter((r): r is typeof r & { usd: number } => typeof r.usd === "number");

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          Use a motion-control model. You give it a photo of the person (or any character) and a reference video, say of a dancer, and it makes a clip of
          your person doing exactly what the video shows, for as long as the video runs. higgsfree runs {rows.map((r) => r.name).join(" and ")} on your own{" "}
          {keyName} key
          {priced.length > 0 ? `: a ${SECONDS}-second clip costs ${priced.map((r) => `${priceText(r.usd)} with ${r.name}`).join(" or ")}` : ""}.
        </P>

        <H2>How to do it in higgsfree</H2>
        <List>
          <li>
            <Strong>Add a {keyName} key.</Strong> Create one at <TextLink href="https://fal.ai/dashboard/keys">fal.ai/dashboard/keys</TextLink>, then press{" "}
            <Strong>Add key</Strong> at the top of <TextLink href="/">higgsfree.com</TextLink> and paste it under fal.
          </li>
          <li>
            <Strong>Pick Kling 3.0 Motion Control.</Strong> In the video studio, open the model picker and choose it (Pro or Standard).
          </li>
          <li>
            <Strong>Add the photo and the reference video.</Strong> The photo is the character; the video is the motion to copy. It must run at least {minSec}{" "}
            seconds.
          </li>
          <li>
            <Strong>Choose whose orientation to keep.</Strong> <Strong>Follow video</Strong> makes the character&apos;s orientation follow the reference video
            and takes a reference of up to {maxSec.video} seconds. <Strong>Follow image</Strong> keeps your photo&apos;s orientation and takes up to{" "}
            {maxSec.image} seconds.
          </li>
          <li>
            <Strong>Generate.</Strong> The clip is as long as the reference video, and the price shows before you press Generate.
          </li>
        </List>

        <H2>What it costs</H2>
        <ModelTable
          head={["Model", "Per second", `${SECONDS}-second clip`]}
          rows={rows.map((r) => ({ key: r.id, cells: [r.name, perSecond(r.usd), priceText(r.usd)] }))}
        />
        <Note>
          {keyName}&apos;s list price, from the price list higgsfree uses, when this page was built on {formatPriceDate(builtOn)}. You pay per second of the
          clip, which is as long as the reference video.
        </Note>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "How do I make the person in a photo move exactly like the dancer in a reference video?",
              a: (
                <p>
                  Use Kling 3.0 Motion Control: add your {keyName} key in higgsfree, pick the model in the video studio, add the photo and the dance video, and
                  press Generate. The person in the photo performs the dance, for as long as the video runs.
                </p>
              ),
            },
            {
              q: "How long can the reference video be?",
              a: (
                <p>
                  At least {minSec} seconds, and up to {maxSec.video} seconds when the character follows the video&apos;s orientation, or {maxSec.image} seconds
                  when it keeps the photo&apos;s.
                </p>
              ),
            },
            {
              q: "Which key do I need?",
              a: (
                <p>
                  A {keyName} key: motion control runs only on {keyName} in higgsfree. See <TextLink href="/fal">using a fal key</TextLink>.
                </p>
              ),
            },
            {
              q: "Do I need a subscription?",
              a: (
                <p>
                  No. higgsfree is free and has no accounts; {keyName} bills each clip per second to your balance with it, at its own price.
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
