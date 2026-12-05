import type { Metadata } from "next";
import { findImageModel, findVideoModel } from "@shared/models";
import { FAQ_ACCOUNT, FAQ_SELF_HOST, GuideLinks, priceRange } from "@/components/content/About";
import { Faq } from "@/components/content/Faq";
import { PriceTable } from "@/components/content/PriceTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { Page } from "@/components/layout/Page";
import { columnRange, findTable, type ClipTable } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { PROVIDER_NAME } from "@/lib/providers";
import { card } from "../meta";
import { formatPriceDate, loadClipPrices } from "../clip-prices";

/** Prerendered once per build (the per-clip prices come from the build's catalogs). */
export const dynamic = "force-static";

const PATH = "/openart-alternative";
const TITLE = "An OpenArt alternative without a subscription: pay per image or clip";
const DESCRIPTION =
  "higgsfree is a free, open-source AI image and video studio with no subscription and no credits: it runs Seedance 2.5, Veo 3.1, Kling 3.0, Nano Banana Pro and more on your own provider keys, and you pay the provider per generation. Independent; not affiliated with OpenArt.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  ...card({ url: PATH, title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

/**
 * OpenArt's US list prices and terms, from openart.ai/pricing (prices shown in USD), its help center
 * (openart.ai/help: credits, add-ons, data retention) and its llms.txt ("Last updated: 2026-12-04"), read 5 December
 * 2026. OpenArt doesn't publish how many credits each model spends: its form shows it before you generate, and the
 * help center gives 100 to 800+ credits for a video as a rough guide. Re-read those pages before changing anything here.
 */
const OPENART_SOURCE_DATE = "5 December 2026";
const OPENART_PLANS = [
  { plan: "Starter", credits: 4_000, monthly: 14, yearly: 13 },
  { plan: "Plus", credits: 12_000, monthly: 34, yearly: 27 },
  { plan: "Pro", credits: 24_000, monthly: 56, yearly: 44 },
  { plan: "Wonder", credits: 106_000, monthly: 240, yearly: 175 },
] as const;
const ADD_ON = { usd: 15, credits: 5_000, validDays: 60 } as const;
/** The help center's rough guide for one video, in credits ("100–800+"). */
const VIDEO_CREDITS = { low: 100, high: 800 } as const;
/** Days OpenArt keeps the creations of an account that never subscribed, and after a subscription ends. */
const RETENTION = { neverSubscribed: 7, afterSubscription: 14 } as const;
/**
 * Higgsfield's smallest plan, from higgsfield.ai/pricing (its `pricing.md`, "Last updated: 2026-12-05"), read
 * 5 December 2026, for the "few videos a month" question.
 */
const HIGGSFIELD_STARTER = { monthly: 19, credits: 270 } as const;

/**
 * Models OpenArt names on its own pages (llms.txt, the video generator page) that higgsfree runs too, each with the
 * catalog id it runs as here. Only the ones the catalog still lists are named. Version mismatches (OpenArt's GPT Image
 * 2.5, Seedream 5.0 Pro, FLUX 3 Image against 2.6, 5.5 and 3.1 here) are left out on purpose.
 */
const SHARED_MODELS: readonly { name: string; id: string; kind: "video" | "image" }[] = [
  { name: "Seedance 2.5", id: "bytedance/seedance-2.5", kind: "video" },
  { name: "Veo 3.1", id: "google/veo-3.1", kind: "video" },
  { name: "Kling 3.0", id: "kwaivgi/kling-v3.0-pro", kind: "video" },
  { name: "Kling 4.0", id: "fal/kling-v4", kind: "video" },
  { name: "Kling 3.0 Motion Control", id: "fal/kling-v3-pro-motion-control", kind: "video" },
  { name: "Wan 3.0", id: "alibaba/wan-3.0", kind: "video" },
  { name: "MiniMax H3", id: "minimax/hailuo-3", kind: "video" },
  { name: "Gemini Omni Flash", id: "google/gemini-omni-flash-1.2", kind: "video" },
  { name: "PixVerse 6", id: "fal/pixverse-v6", kind: "video" },
  { name: "Nano Banana Pro", id: "google/gemini-3-pro-image", kind: "image" },
];
/** How many clips "a few a month" means in the worked example. */
const FEW = 3;

const per1000 = (usd: number, credits: number): number => (usd / credits) * 1000;
const ROWS = OPENART_PLANS.map((p) => ({ ...p, perMonthly: per1000(p.monthly, p.credits), perYearly: per1000(p.yearly, p.credits) }));
const STARTER = ROWS[0]!;
const WONDER = ROWS[ROWS.length - 1]!;
const videoCost = (perThousand: number, credits: number): string => formatUsd((perThousand / 1000) * credits);

/** "$14", "$5.25": whole dollars without the cents. */
const usd = (n: number): string => formatUsd(n).replace(/\.00$/, "");
/** "$14/mo ($13/mo billed yearly)". */
const planPrice = (monthly: number, yearly: number): string => `${usd(monthly)}/mo (${usd(yearly)}/mo billed yearly)`;

/** "A, B and C". */
const joinList = (xs: string[]): string => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : (xs[0] ?? ""));

/** "Revana" or "APIMart and Revana": the providers charging the lowest price in a column. */
function cheapestProviders(table: ClipTable, key: string, min: number): string {
  const i = table.columns.findIndex((c) => c.key === key);
  const names = table.rows.filter((r) => typeof r.cells[i] === "number" && (r.cells[i] as number) - min < 0.005).map((r) => PROVIDER_NAME[r.provider]);
  return joinList(names);
}

export default async function OpenArtAlternativePage() {
  const { tables, pricedAt } = await loadClipPrices();
  const seedance = findTable(tables, "seedance");
  const range = columnRange(seedance, "720");
  const cheapestName = range ? cheapestProviders(seedance, "720", range.min) : "";
  const shared = joinList(
    SHARED_MODELS.filter((m) => {
      const model = m.kind === "video" ? findVideoModel(m.id) : findImageModel(m.id);
      return model !== undefined && !("hidden" in model && model.hidden);
    }).map((m) => m.name),
  );
  const rangeSentence = range ? ` A 5-second Seedance 2.5 clip at 720p with sound costs ${priceRange(range)}, depending on the provider.` : "";

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          higgsfree is a free, open-source studio for AI images and video that runs in your browser. Like OpenArt, it puts many models in one place
          {shared ? `, among them ${shared}, which OpenArt offers too` : ""}. Unlike OpenArt, there is no subscription and there are no credits: you add your
          own key from a provider such as OpenRouter, fal or kie.ai, and you pay that provider for each image or clip you make, at its own price.
          {rangeSentence}
        </P>
        <P>
          On OpenArt, buying credits means subscribing: its help center says extra credits can only be bought as an add-on to an active subscription. higgsfree is an
          independent project, not affiliated with OpenArt. It takes no payment and has no accounts.
        </P>

        <H2>What OpenArt costs, and what a credit is worth</H2>
        <P>
          OpenArt sells four plans for individuals, each with a monthly allowance of credits, and each generation spends some. New accounts get some free
          credits to start, and on the free plan videos carry an OpenArt watermark.
        </P>
        <div className="mt-4 overflow-x-auto rounded-card border border-border bg-panel">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3 text-label">
                  OpenArt plan
                </th>
                <th scope="col" className="px-4 py-3 text-label">
                  Price
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Credits a month
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Per 1,000 credits
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.plan} className="border-b border-border last:border-b-0">
                  <th scope="row" className="px-4 py-2.5 text-body font-medium whitespace-nowrap text-fg">
                    {r.plan}
                  </th>
                  <td className="px-4 py-2.5 text-body text-fg-muted">{planPrice(r.monthly, r.yearly)}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">{r.credits.toLocaleString("en-US")}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">
                    {formatUsd(r.perMonthly)} ({formatUsd(r.perYearly)} yearly)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>
          OpenArt figures from <TextLink href="https://openart.ai/pricing">openart.ai/pricing</TextLink> and its{" "}
          <TextLink href="https://openart.ai/help">help center</TextLink>, US prices before tax and without promotions, read {OPENART_SOURCE_DATE}.
          &ldquo;Per 1,000 credits&rdquo; assumes every credit of the month gets used.
        </Note>
        <P>
          How many credits a generation takes depends on the model, the length and the resolution. OpenArt shows the number in its form before you generate;
          its pricing page doesn&apos;t list it per model, and its help center gives {VIDEO_CREDITS.low} to {VIDEO_CREDITS.high} or more credits for a video as a rough guide.
          At that rate a video works out to {videoCost(STARTER.perMonthly, VIDEO_CREDITS.low)} to {videoCost(STARTER.perMonthly, VIDEO_CREDITS.high)} or
          more on {STARTER.plan} billed monthly, and {videoCost(WONDER.perYearly, VIDEO_CREDITS.low)} to {videoCost(WONDER.perYearly, VIDEO_CREDITS.high)} or
          more on {WONDER.plan} billed yearly, if the whole month&apos;s credits get used.
        </P>

        <H2>Credits that don&apos;t roll over</H2>
        <List>
          <li>
            <Strong>Monthly credits reset</Strong> on your billing date, and what you didn&apos;t use doesn&apos;t carry over.
          </li>
          <li>
            <Strong>Extra credits need a plan.</Strong> They come only as an add-on to Plus, Pro or Wonder: {usd(ADD_ON.usd)} for{" "}
            {ADD_ON.credits.toLocaleString("en-US")} credits, charged every month until you cancel. Add-on credits do roll over, but they expire{" "}
            {ADD_ON.validDays} days after they&apos;re issued, and you need an active subscription to use them.
          </li>
          <li>
            <Strong>Cancelling</Strong> keeps your plan until the end of the billing period; then the unused credits are gone.
          </li>
        </List>

        <H2>Paying per clip instead</H2>
        <P>On your own key, each provider charges its list price for each clip. A 5-second Seedance 2.5 clip at 720p with sound:</P>
        <PriceTable table={seedance} />
        <Note>
          Provider list prices when this page was built, on {formatPriceDate(pricedAt)}. The composer shows the same price next to Generate.{" "}
          <TextLink href="/pay-per-clip">Veo 3.1 and Kling 3.0 prices too</TextLink>.
        </Note>
        {range ? (
          <P>
            For example, {FEW} of these clips in a month cost {formatUsd(FEW * range.min)} at {cheapestName}&apos;s price, and a month with no clips costs
            nothing. On OpenArt, once the free credits are spent, the smallest plan is {usd(STARTER.monthly)} a month ({usd(STARTER.yearly)} billed yearly)
            however much of it you use. What you top up with a provider stays in your balance there, under its terms.
          </P>
        ) : null}

        <H2>When OpenArt is the better choice</H2>
        <List>
          <li>
            <Strong>You don&apos;t want to manage API keys.</Strong> OpenArt is one account and one bill. higgsfree needs a key from at least one provider, and
            an account with that provider.
          </li>
          <li>
            <Strong>You want OpenArt&apos;s own tools</Strong>: Director mode for multi-scene videos up to 5 minutes, Characters you build once and reuse, Brand
            Kit, 3D Worlds and music generation. higgsfree has none of these.
          </li>
          <li>
            <Strong>You want to generate from ChatGPT, Claude or Cursor.</Strong> OpenArt has a connector for them; higgsfree doesn&apos;t.
          </li>
          <li>
            <Strong>You generate a lot, every month.</Strong> A plan used in full brings a credit down to {formatUsd(WONDER.perYearly)} per 1,000 on{" "}
            {WONDER.plan} billed yearly, which can cost less than paying per clip.
          </li>
          <li>
            <Strong>You work in a team.</Strong> OpenArt&apos;s Enterprise plan shares one pool of credits that don&apos;t expire. higgsfree keeps each library
            in one browser.
          </li>
        </List>

        <H2>When higgsfree is the better choice</H2>
        <List>
          <li>
            <Strong>You make a few images or clips a month</Strong>, or your usage swings, and you don&apos;t want to pay for a month you barely use.
          </li>
          {shared ? (
            <li>
              <Strong>You want the same models without a plan.</Strong> {shared} run in higgsfree on your own keys.
            </li>
          ) : null}
          <li>
            <Strong>You want to see every provider&apos;s price.</Strong> higgsfree shows what each provider charges for a clip before you generate, and runs it on
            the cheapest one you have a key for.
          </li>
          <li>
            <Strong>You want to keep your work without a plan.</Strong> higgsfree keeps your library in your browser, and you can export it as a zip. OpenArt
            deletes the creations of accounts that never subscribed after {RETENTION.neverSubscribed} days, and gives you {RETENTION.afterSubscription} days to
            download them after a subscription ends.
          </li>
          <li>
            <Strong>You already have an OpenRouter or fal key</Strong> and want a real interface on top of it: see{" "}
            <TextLink href="/openrouter">using OpenRouter credits</TextLink> and <TextLink href="/fal">using a fal key</TextLink>.
          </li>
          <li>
            <Strong>You&apos;d rather host the studio yourself.</Strong> The source is on GitHub.
          </li>
        </List>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "Is there an OpenArt alternative without a subscription?",
              a: (
                <p>
                  Yes: higgsfree is a free, open-source studio for AI images and video that runs in your browser. Add a key from a provider such as OpenRouter or
                  fal, and each image or clip is billed to that provider at its own price, with no plan and no credits.
                  {rangeSentence}
                </p>
              ),
            },
            {
              q: "Can I buy OpenArt credits without a subscription?",
              a: (
                <p>
                  No. OpenArt&apos;s help center says extra credits can only be bought as an add-on to an active subscription, from the Plus plan:{" "}
                  {usd(ADD_ON.usd)} for {ADD_ON.credits.toLocaleString("en-US")} credits, every month until you cancel. New accounts get some free credits to
                  start.
                </p>
              ),
            },
            {
              q: "Do OpenArt credits roll over?",
              a: (
                <p>
                  Monthly plan credits don&apos;t: they reset on your billing date. Add-on credits do, but each pack expires {ADD_ON.validDays} days after
                  it&apos;s issued, and using them needs an active subscription.
                </p>
              ),
            },
            {
              q: "Is OpenArt or Higgsfield better value if I only make a few videos a month?",
              a: (
                <p>
                  Both sell monthly plans whose credits don&apos;t roll over, so what you don&apos;t use in a month is lost. The smallest plans are{" "}
                  {usd(STARTER.monthly)} a month on OpenArt ({STARTER.credits.toLocaleString("en-US")} credits) and {usd(HIGGSFIELD_STARTER.monthly)} a month
                  on Higgsfield ({HIGGSFIELD_STARTER.credits} credits), and neither lists how many credits each model spends.
                  {range
                    ? ` Paid per clip, ${FEW} Seedance 2.5 clips of 5 seconds at 720p cost ${formatUsd(FEW * range.min)} at ${cheapestName}'s price, and a month with none costs nothing.`
                    : ""}{" "}
                  <TextLink href="/higgsfield-alternative">higgsfree and Higgsfield compared</TextLink>.
                </p>
              ),
            },
            FAQ_ACCOUNT,
            FAQ_SELF_HOST,
          ]}
        />
        <GuideLinks className="mt-8" />
        <Note>
          <Strong>higgsfree</Strong> is an independent, open-source project, not affiliated with OpenArt, Krea or Higgsfield.{" "}
          <TextLink href="/krea-alternative">higgsfree and Krea compared</TextLink> ·{" "}
          <TextLink href="/higgsfield-alternative">higgsfree and Higgsfield compared</TextLink> ·{" "}
          <TextLink href="https://github.com/l-portet/higgsfree">Source on GitHub</TextLink>.
        </Note>
      </Article>
    </Page>
  );
}
