import type { Metadata } from "next";
import { Faq } from "@/components/content/Faq";
import { PriceTable } from "@/components/content/PriceTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { GuideLinks } from "@/components/content/About";
import { Page } from "@/components/layout/Page";
import { columnRange, findTable } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { card } from "../meta";
import { formatPriceDate, loadClipPrices } from "../clip-prices";

/** Prerendered once per build: the prices are the build's. */
export const dynamic = "force-static";

const TITLE = "What one AI video clip costs, with no subscription";
const DESCRIPTION =
  "Per-clip prices for Veo 3.1, Kling 3.0 and Seedance 2.5 on OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance, Replicate and Wivy. Pay the provider per clip, at its own price.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/pay-per-clip" },
  ...card({ url: "/pay-per-clip", title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

const range = (r: { min: number; max: number } | undefined): string => (r ? `${formatUsd(r.min)} to ${formatUsd(r.max)}` : "a price that varies");

export default async function PayPerClipPage() {
  const { tables, pricedAt, openRouterLive } = await loadClipPrices();
  const veo = findTable(tables, "veo");
  const kling = findTable(tables, "kling");
  const seedance = findTable(tables, "seedance");
  const date = formatPriceDate(pricedAt);

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          An 8-second Veo 3.1 Fast clip at 720p with sound costs {range(columnRange(veo, "fast-720"))}, depending on which provider runs it. A 5-second Kling 3.0
          Standard clip at 720p without sound costs {range(columnRange(kling, "std-silent"))}, and a 5-second Seedance 2.5 clip at 720p with sound{" "}
          {range(columnRange(seedance, "720"))}.
        </P>
        <P>
          These are the providers&apos; own list prices, per clip, with no monthly plan. higgsfree shows them side by side before you generate, then runs each clip
          on the cheapest provider you have a key for. <TextLink href="/">Open the studio</TextLink>.
        </P>

        {tables.map((t) => (
          <PriceTable key={t.id} table={t} />
        ))}
        <Note>
          Page built on {date}. The lowest price in each column is highlighted; &ldquo;—&rdquo; means the provider doesn&apos;t offer that clip.
        </Note>

        <H2>How these prices are worked out</H2>
        <List>
          <li>
            Each figure is the provider&apos;s list price for that exact clip (length, resolution, sound), from the same price tables higgsfree uses to pick a
            provider. The composer shows the same numbers next to Generate.
          </li>
          <li>kie.ai prices in credits; one credit is $0.005. OpenRouter and ByteDance price Seedance by video tokens, and the figure is what that clip comes to.</li>
          <li>
            APIMart&apos;s figures are the price its site shows (its Gold tier). An account on another tier may pay a different rate; after each run, higgsfree
            records what was actually charged.
          </li>
          <li>fal reports no cost after a run, so fal figures stay estimates.</li>
          <li>
            {openRouterLive
              ? `OpenRouter's prices, and which models it offers, were read from its live catalog when this page was built, on ${date}.`
              : "OpenRouter's live catalog couldn't be read when this page was built, so its prices come from higgsfree's own catalog."}{" "}
            The other providers&apos; figures come from the price tables in higgsfree&apos;s source, as last read from each provider&apos;s pricing page.
            Prices change, so check the price next to Generate before a big batch.
          </li>
          <li>A clip you throw away costs the same as one you keep, so budget for a few tries per clip you use.</li>
        </List>

        <H2>When a subscription is the better deal</H2>
        <P>
          If you generate a lot, a plan can cost less per clip, and some plans include unlimited generations on selected models: Higgsfield&apos;s paid plans
          do, on higgsfield.ai only. Paying per clip wins when you make a few clips a month, or when your usage swings, because subscription credits usually
          expire. Higgsfield&apos;s pricing page says &ldquo;Subscription credits do not roll over and expire at the end of each credit cycle.&rdquo;
        </P>
        <Note>
          Source: <TextLink href="https://higgsfield.ai/pricing">higgsfield.ai/pricing</TextLink>, US prices, read 2 December 2026. See also{" "}
          <TextLink href="/higgsfield-alternative">higgsfree and Higgsfield compared</TextLink>.
        </Note>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "Do I need a subscription?",
              a: (
                <p>
                  No. You add a key from a provider (one OpenRouter key covers many models) and pay that provider per clip. higgsfree itself is free and open
                  source.
                </p>
              ),
            },
            {
              q: "Who do I pay?",
              a: <p>The provider: OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance, Replicate or Wivy, at their own prices. higgsfree adds nothing on top.</p>,
            },
            {
              q: "Which provider runs my clip?",
              a: (
                <p>
                  The cheapest one you have a key for that takes the request. Hover the price next to Generate to compare them, or pick another provider by hand.
                </p>
              ),
            },
            {
              q: "Do I need an account with higgsfree?",
              a: (
                <p>
                  No. There are no higgsfree accounts. Your keys stay in your browser and go only to their provider; see{" "}
                  <TextLink href="https://github.com/l-portet/higgsfree/blob/main/SECURITY.md">SECURITY.md</TextLink> for what the hosted site can and
                  can&apos;t see.
                </p>
              ),
            },
          ]}
        />
        <GuideLinks className="mt-8" />
        <Note>
          <Strong>higgsfree</Strong> is an independent, open-source project, not affiliated with Higgsfield.{" "}
          <TextLink href="https://github.com/l-portet/higgsfree">Source on GitHub</TextLink>.
        </Note>
      </Article>
    </Page>
  );
}
