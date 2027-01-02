import type { Metadata } from "next";
import { Faq } from "@/components/content/Faq";
import { PriceTable } from "@/components/content/PriceTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { GuideLinks } from "@/components/content/About";
import { Page } from "@/components/layout/Page";
import { cheapestProviders, columnRange, findTable } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { PROVIDER_NAME } from "@/lib/providers";
import { card } from "../meta";
import { formatPriceDate, loadClipPrices } from "../clip-prices";

/** Prerendered once per build: the prices are the build's. */
export const dynamic = "force-static";

const TITLE = "What one AI video clip costs, with no subscription";
const DESCRIPTION =
  "Per-clip prices for Seedance 2.6 and 2.5, Kling 4.5 and 3.0, and Veo 3.1 on OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance and Replicate. Pay the provider per clip, at its own price.";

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
  const kling45 = findTable(tables, "kling45");
  const kling = findTable(tables, "kling");
  const seedance = findTable(tables, "seedance");
  const date = formatPriceDate(pricedAt);
  const kling45Keys = kling45.rows.map((r) => PROVIDER_NAME[r.provider]);
  const kling45Cheapest = cheapestProviders(kling45, "5s").map((p) => PROVIDER_NAME[p]);
  const seedance26 = findTable(tables, "seedance26");
  const seedance26Keys = seedance26.rows.map((r) => PROVIDER_NAME[r.provider]);
  const seedance26Cheapest = cheapestProviders(seedance26, "720").map((p) => PROVIDER_NAME[p]);

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          An 8-second Veo 3.1 Fast clip at 720p with sound costs {range(columnRange(veo, "fast-720"))}, depending on which provider runs it. A 5-second Kling 4.5
          clip at 1080p costs {range(columnRange(kling45, "5s"))}, a 5-second Kling 3.0 Standard clip at 720p without sound{" "}
          {range(columnRange(kling, "std-silent"))}. A 5-second clip at 720p with sound costs {range(columnRange(seedance26, "720"))} with Seedance 2.6 and{" "}
          {range(columnRange(seedance, "720"))} with Seedance 2.5.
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
          <li>kie.ai prices in credits; one credit is $0.005. OpenRouter and ByteDance price Seedance by video tokens, as fal does for Seedance 2.6, and the figure is what a 16:9 clip comes to.</li>
          <li>
            Revana and Replicate list Seedance 2.6 too (read 22 December 2026), but higgsfree doesn&apos;t run it there yet, so they are not in its table.
          </li>
          <li>
            APIMart&apos;s figures are the price its site shows (its Gold tier). An account on another tier may pay a different rate; after each run, higgsfree
            records what was actually charged.
          </li>
          <li>
            Kling 4.5 is a preview, and its price has moved since launch: fal and kie.ai charge more for it than they did in December, while
            APIMart&apos;s price is the same (read 2 January 2027).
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
          do, on higgsfield.ai and through its MCP in Claude and ChatGPT. Paying per clip wins when you make a few clips a month, or when your usage swings,
          because subscription credits usually expire. Higgsfield&apos;s pricing page says &ldquo;Subscription credits do not roll over and expire at the end of
          each credit cycle.&rdquo;
        </P>
        <Note>
          Source: <TextLink href="https://higgsfield.ai/pricing">higgsfield.ai/pricing</TextLink>, US prices, read 27 December 2026. See also{" "}
          <TextLink href="/higgsfield-alternative">higgsfree and Higgsfield compared</TextLink>.
        </Note>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "How much does a Kling 4.5 clip cost?",
              a: (
                <p>
                  A 5-second clip at 1080p costs {range(columnRange(kling45, "5s"))} and a 10-second one {range(columnRange(kling45, "10s"))}, depending on the
                  provider. {kling45Cheapest.join(" and ")} {kling45Cheapest.length === 1 ? "has" : "have"} the lowest price in the table above. In higgsfree,
                  Kling 4.5 makes clips of 3 to 45 seconds and needs a {kling45Keys.slice(0, -1).join(", ")} or {kling45Keys.at(-1)} key.
                </p>
              ),
            },
            {
              q: "How much does a Seedance 2.6 clip cost?",
              a: (
                <p>
                  A 5-second clip with sound costs {range(columnRange(seedance26, "720"))} at 720p, {range(columnRange(seedance26, "1080"))} at 1080p and{" "}
                  {range(columnRange(seedance26, "4k"))} at 4K, depending on the provider. {seedance26Cheapest.join(" and ")}{" "}
                  {seedance26Cheapest.length === 1 ? "has" : "have"} the lowest 720p price in the table above. In higgsfree, Seedance 2.6 makes clips of 4 to 30
                  seconds and needs a key from {seedance26Keys.slice(0, -1).join(", ")} or {seedance26Keys.at(-1)}.
                </p>
              ),
            },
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
