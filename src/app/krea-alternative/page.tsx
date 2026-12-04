import type { Metadata } from "next";
import { findImageModel, IMAGE_MODELS } from "@shared/models";
import type { ProviderId } from "@shared/types";
import { FAQ_ACCOUNT, FAQ_SELF_HOST, GuideLinks, priceRange } from "@/components/content/About";
import { Faq } from "@/components/content/Faq";
import { PriceTable } from "@/components/content/PriceTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { Page } from "@/components/layout/Page";
import { buildImageModel } from "@/lib/catalog";
import { columnRange, findTable, type ClipTable } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { imagePrices } from "@/lib/image-prices";
import { PROVIDER_NAME } from "@/lib/providers";
import { card } from "../meta";
import { formatPriceDate, loadClipPrices } from "../clip-prices";
import { loadLiveCatalog } from "../live-catalog";

/** Prerendered once per build (the Seedance prices and the Krea models on OpenRouter come from the build's catalogs). */
export const dynamic = "force-static";

const PATH = "/krea-alternative";
const TITLE = "A Krea alternative with no monthly plan: pay only for what you generate";
const DESCRIPTION =
  "higgsfree is a free, open-source AI image and video studio, like Krea but with no plan and no compute units: it runs Veo 3.1, Kling 3.0, Seedance 2.5, Nano Banana Pro and more on your own provider keys, and you pay the provider per generation. Independent; not affiliated with Krea.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  ...card({ url: PATH, title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

/**
 * Krea's US list prices, from krea.ai/pricing and its `pricing.md` ("Last updated: 2026-12-04"), read 4 December
 * 2026. Krea's FAQ counts a 5-second 720p Seedance 2.5 video with no video reference as about 856 compute units and
 * works out the per-video cost the same way as below (Basic $1.54 monthly, $0.90 yearly). Re-read the page before
 * changing anything here.
 */
const KREA_SOURCE_DATE = "4 December 2026";
const KREA_SEEDANCE_UNITS = 856;
const KREA_PLANS = [
  { plan: "Basic", units: 5_000, monthly: 9, yearly: 5.25 },
  { plan: "Pro", units: 20_000, monthly: 35, yearly: 21 },
  { plan: "Max 40k", units: 40_000, monthly: 70, yearly: 42 },
  { plan: "Max 100k", units: 100_000, monthly: 165, yearly: 99 },
] as const;
/** How many of these clips "a few a month" means in the worked example. */
const FEW = 3;

const perVideo = (price: number, units: number): number => (price / units) * KREA_SEEDANCE_UNITS;
const KREA_ROWS = KREA_PLANS.map((p) => ({
  ...p,
  videos: Math.floor(p.units / KREA_SEEDANCE_UNITS),
  perMonthly: perVideo(p.monthly, p.units),
  perYearly: perVideo(p.yearly, p.units),
}));
const KREA_MONTHLY_LOW = Math.min(...KREA_ROWS.map((r) => r.perMonthly));
const KREA_MONTHLY_HIGH = Math.max(...KREA_ROWS.map((r) => r.perMonthly));
const KREA_YEARLY_LOW = Math.min(...KREA_ROWS.map((r) => r.perYearly));
const KREA_YEARLY_HIGH = Math.max(...KREA_ROWS.map((r) => r.perYearly));
const BASIC = KREA_ROWS[0];
const yearlyRange = `${formatUsd(KREA_YEARLY_LOW)} to ${formatUsd(KREA_YEARLY_HIGH)}`;

/** "$9", "$5.25": whole dollars without the cents. */
const usd = (n: number): string => formatUsd(n).replace(/\.00$/, "");
/** "$9/mo ($5.25/mo billed yearly)". */
const planPrice = (monthly: number, yearly: number): string => `${usd(monthly)}/mo (${usd(yearly)}/mo billed yearly)`;

/** "Revana" or "APIMart and Revana": the providers charging the lowest price in a column. */
function cheapestProviders(table: ClipTable, key: string, min: number): string {
  const i = table.columns.findIndex((c) => c.key === key);
  const names = table.rows.filter((r) => typeof r.cells[i] === "number" && (r.cells[i] as number) - min < 0.005).map((r) => PROVIDER_NAME[r.provider]);
  return names.join(" and ");
}

/**
 * Where the cheapest per-clip price sits against Krea's per-video figures. Worked out per build, never assumed: a
 * price inside either of Krea's ranges gets a neutral sentence, since it beats some plans and not others.
 */
function verdict(cheapest: number): string {
  const c = formatUsd(cheapest);
  if (cheapest < KREA_YEARLY_LOW) return `${c} a clip is less than a video costs on any of these Krea plans, even billed yearly.`;
  if (cheapest > KREA_YEARLY_HIGH && cheapest < KREA_MONTHLY_LOW)
    return `${c} a clip is less than a video costs on any of these Krea plans billed monthly, and more than billed yearly, where it works out to ${yearlyRange} if you use every unit.`;
  if (cheapest > KREA_MONTHLY_HIGH) return `${c} a clip is more than a video costs on any of these Krea plans, even billed monthly, if you use every unit of the month.`;
  return `${c} a clip is within the range of Krea's per-video figures, if you use every unit of the month.`;
}

/** "A, B and C" (or "A, B or C"). */
const joinList = (xs: string[], last = "and"): string => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} ${last} ${xs.at(-1)}` : (xs[0] ?? ""));
const KREA_2_LARGE = "krea/krea-2-large";

export default async function KreaAlternativePage() {
  const { tables, pricedAt } = await loadClipPrices();
  const seedance = findTable(tables, "seedance");
  const range = columnRange(seedance, "720");
  const cheapestName = range ? cheapestProviders(seedance, "720", range.min) : "";

  // Krea's own models in the app: the curated ones (Krea 2), and any other Krea model OpenRouter lists, which the
  // picker shows as untested. OpenRouter is named only when its live catalog lists the model.
  const live = await loadLiveCatalog();
  const liveImage = live.image ? new Map(live.image.map((s) => [s.id, s])) : undefined;
  const kreaModels = IMAGE_MODELS.filter((m) => m.provider === "krea" && !m.caps.upscale);
  const kreaNames = joinList(kreaModels.map((m) => m.name));
  const pricesOf = (id: string) => imagePrices(id, "1K").filter((p) => p.provider !== "openrouter" || !liveImage || liveImage.has(id));
  const kreaPrices = findImageModel(KREA_2_LARGE) ? pricesOf(KREA_2_LARGE) : [];
  const kreaLow = kreaPrices.length > 0 ? Math.min(...kreaPrices.map((p) => p.usd)) : undefined;
  // The providers that run every Krea model, so the sentence holds for each one it names.
  const kreaCommon = kreaModels
    .map((m) => new Set(pricesOf(m.id).map((p) => p.provider)))
    .reduce<Set<ProviderId> | undefined>((acc, set) => (acc ? new Set([...acc].filter((p) => set.has(p))) : set), undefined);
  const kreaKeys = kreaCommon && kreaCommon.size > 0 ? `${joinList([...kreaCommon].map((p) => PROVIDER_NAME[p]), "or")} key` : "provider keys";
  const kreaDiscovered = [...(liveImage?.values() ?? [])]
    .filter((s) => s.id.startsWith("krea/") && !findImageModel(s.id))
    .flatMap((s) => buildImageModel(s)?.name ?? []);

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          higgsfree is a free, open-source studio for AI images and video that runs in your browser, like Krea, but with no plan and no compute units. It runs
          Veo 3.1, Kling 3.0, Seedance 2.5, Nano Banana Pro and more on your own keys from providers such as OpenRouter, fal or kie.ai, and you pay the provider
          for each image or clip you make, at its own price.
          {range ? ` A 5-second Seedance 2.5 clip at 720p with sound costs ${priceRange(range)}, depending on the provider.` : ""}
        </P>
        <P>
          Nothing is bought in advance beyond what you top up with a provider, so there are no monthly units to lose. higgsfree is an independent project, not
          affiliated with Krea. It takes no payment and has no accounts.
        </P>

        <H2>A Seedance 2.5 video on Krea and on your own key</H2>
        <P>
          Krea sells plans with a monthly allowance of compute units, and each generation spends some. Its pricing page counts a 5-second 720p Seedance 2.5 video
          with no video reference as about {KREA_SEEDANCE_UNITS} units. Spread over each plan&apos;s price, that comes to:
        </P>
        <div className="mt-4 overflow-x-auto rounded-card border border-border bg-panel">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3 text-label">
                  Krea plan
                </th>
                <th scope="col" className="px-4 py-3 text-label">
                  Price
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Units a month
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Videos a month
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Per video
                </th>
              </tr>
            </thead>
            <tbody>
              {KREA_ROWS.map((r) => (
                <tr key={r.plan} className="border-b border-border last:border-b-0">
                  <th scope="row" className="px-4 py-2.5 text-body font-medium whitespace-nowrap text-fg">
                    {r.plan}
                  </th>
                  <td className="px-4 py-2.5 text-body text-fg-muted">{planPrice(r.monthly, r.yearly)}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">{r.units.toLocaleString("en-US")}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">about {r.videos}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">
                    {formatUsd(r.perMonthly)} ({formatUsd(r.perYearly)} yearly)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>
          Krea figures from <TextLink href="https://www.krea.ai/pricing">krea.ai/pricing</TextLink>, US prices before tax and without promotions, read{" "}
          {KREA_SOURCE_DATE}. &ldquo;Per video&rdquo; assumes the whole month&apos;s units go on these videos, as Krea&apos;s own FAQ works it out.
        </Note>

        <P>On your own key, each provider charges its list price for the same length and resolution:</P>
        <PriceTable table={seedance} />
        <Note>
          Provider list prices when this page was built, on {formatPriceDate(pricedAt)}. The composer shows the same price next to Generate.{" "}
          <TextLink href="/pay-per-clip">Veo 3.1 and Kling 3.0 prices too</TextLink>.
        </Note>

        {range ? (
          <>
            <P>
              At {cheapestName}&apos;s price, {verdict(range.min)} The difference is what happens to what you don&apos;t use. On Basic, Pro and Max, Krea
              allocates units monthly and they don&apos;t roll over. Paid per clip, you&apos;re charged for the clips you make, and the rest of your balance
              stays with the provider, under its terms.
            </P>
            {BASIC ? (
              <P>
                For example, {FEW} of these videos in a month cost {usd(BASIC.monthly)} on Krea&apos;s Basic plan ({usd(BASIC.yearly)} billed yearly),
                or {formatUsd(FEW * range.min)} paid per clip at {cheapestName}&apos;s price.
              </P>
            ) : null}
          </>
        ) : null}

        <H2>When Krea is the better choice</H2>
        <List>
          <li>
            <Strong>You don&apos;t want to manage API keys.</Strong> Krea is one account and one bill. higgsfree needs a key from at least one provider, and an
            account with that provider.
          </li>
          <li>
            <Strong>You want Krea&apos;s own tools</Strong>: real-time generation as you draw, Nodes for chaining models, LoRA training, and plugins for apps
            like Photoshop and After Effects. higgsfree has none of these.
          </li>
          <li>
            <Strong>You generate a lot, every month.</Strong> Billed yearly and used in full, a Krea plan brings a Seedance 2.5 video to {yearlyRange}
            {range && KREA_YEARLY_HIGH < range.min ? ", less than paying per clip" : ""}.
          </li>
          <li>
            <Strong>You work in a team.</Strong> Krea&apos;s Business plans share one pool of units across up to 50 members. higgsfree keeps each library in one
            browser.
          </li>
        </List>

        <H2>When higgsfree is the better choice</H2>
        <List>
          <li>
            <Strong>You make a few images or clips a month</Strong>, or your usage swings, and you don&apos;t want a monthly allowance to lapse.
          </li>
          {kreaLow !== undefined && kreaNames ? (
            <li>
              <Strong>You want Krea&apos;s Krea 2 models without a plan.</Strong> {kreaNames} run in the image studio on your own {kreaKeys}, at{" "}
              {formatUsd(kreaLow)} for a 1K Krea 2 Large image.
            </li>
          ) : null}
          <li>
            <Strong>You want to see every provider&apos;s price.</Strong> higgsfree shows what each provider charges for a clip before you generate, and runs it on
            the cheapest one you have a key for.
          </li>
          <li>
            <Strong>You already have an OpenRouter or fal key</Strong> and want a real interface on top of it: see{" "}
            <TextLink href="/openrouter">using OpenRouter credits</TextLink> and <TextLink href="/fal">using a fal key</TextLink>.
          </li>
          <li>
            <Strong>You&apos;d rather keep your work on your own machine</Strong>, with no account, or host the studio yourself.
          </li>
        </List>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "Is there something like Krea where I only pay for what I generate?",
              a: (
                <p>
                  Yes: higgsfree is a free, open-source studio for AI images and video that runs in your browser. Add a key from a provider such as OpenRouter or
                  fal, and each image or clip is billed to that provider at its own price, with no plan and no monthly units.
                  {range ? ` A 5-second Seedance 2.5 clip at 720p with sound costs ${priceRange(range)}, depending on the provider.` : ""}
                </p>
              ),
            },
            {
              q: "Do Krea's compute units roll over?",
              a: (
                <p>
                  Not on Basic, Pro or Max: Krea&apos;s pricing page says those plans allocate units monthly and they don&apos;t roll over. It says Business and
                  Enterprise plans can roll unused units over, with a rollover period agreed with its sales team.
                </p>
              ),
            },
            {
              q: "Can I use Krea's own models in higgsfree?",
              a: (
                <p>
                  {kreaLow !== undefined && kreaNames
                    ? `Some of them. ${kreaNames} run in the image studio on your own ${kreaKeys}: a 1K Krea 2 Large image costs ${formatUsd(kreaLow)}.`
                    : kreaDiscovered.length > 0
                      ? "Only as untested models."
                      : "No."}
                  {kreaDiscovered.length > 0
                    ? ` With an OpenRouter key, the model picker also lists ${joinList(kreaDiscovered)}, which OpenRouter offers and higgsfree hasn't tested yet.`
                    : ""}{" "}
                  Krea&apos;s tools, such as real-time generation, Nodes and LoRA training, aren&apos;t in higgsfree.
                </p>
              ),
            },
            FAQ_ACCOUNT,
            FAQ_SELF_HOST,
          ]}
        />
        <GuideLinks className="mt-8" />
        <Note>
          <Strong>higgsfree</Strong> is an independent, open-source project, not affiliated with Krea or Higgsfield.{" "}
          <TextLink href="/higgsfield-alternative">higgsfree and Higgsfield compared</TextLink> ·{" "}
          <TextLink href="https://github.com/l-portet/higgsfree">Source on GitHub</TextLink>.
        </Note>
      </Article>
    </Page>
  );
}
