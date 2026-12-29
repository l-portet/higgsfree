import type { Metadata } from "next";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { GuideLinks, SameNameNote } from "@/components/content/About";
import { Page } from "@/components/layout/Page";
import { columnRange, findTable } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import {
  HIGGSFIELD_API_BILLING_DATE,
  HIGGSFIELD_API_MIN_TOP_UP,
  HIGGSFIELD_API_URL,
  HIGGSFIELD_FREE_PLAN,
  HIGGSFIELD_PLANS,
  HIGGSFIELD_SEEDANCE_NOTE,
  HIGGSFIELD_SEEDANCE_PLAN,
  HIGGSFIELD_SOURCE_DATE,
  HIGGSFIELD_TERMS_DATE,
  HIGGSFIELD_TERMS_URL,
  HIGGSFIELD_ULTRA_SIZES,
  higgsfieldPlan,
} from "@/lib/higgsfield";
import { card } from "../meta";
import { loadClipPrices } from "../clip-prices";

/** Prerendered once per build (the Seedance range comes from the build's price tables). */
export const dynamic = "force-static";

const TITLE = "A free, open-source Higgsfield alternative that runs on your own API keys";
const DESCRIPTION =
  "higgsfree is a free, open-source AI image and video studio. It runs Veo 3.1, Kling 3.0, Seedance 2.5 and Nano Banana Pro on your own OpenRouter or fal key, billed per clip at the provider's price. Independent; not affiliated with Higgsfield.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/higgsfield-alternative" },
  ...card({ url: "/higgsfield-alternative", title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

/** To a tenth of a cent: a credit costs a few cents, and whole cents would round $0.015 and $0.025 alike. */
const perCredit = (usd: number, credits: number): string =>
  `$${(usd / credits).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`;

const starter = HIGGSFIELD_PLANS[0]!;

const seedancePlan = higgsfieldPlan(HIGGSFIELD_SEEDANCE_PLAN);
const seedancePlanRow = seedancePlan
  ? `${HIGGSFIELD_SEEDANCE_NOTE}, $${seedancePlan.monthly}/mo${seedancePlan.annual ? ` or $${seedancePlan.annual}/mo billed yearly` : ""}`
  : HIGGSFIELD_SEEDANCE_NOTE;

const ROWS: { label: string; higgsfree: string; higgsfield: string }[] = [
  {
    label: "How you pay",
    higgsfree: "Per clip, to the provider (OpenRouter, fal, kie.ai, APIMart, Revana, ByteDance, Replicate or Wivy), at its list price. higgsfree charges nothing.",
    higgsfield: "A monthly or yearly plan with a credit allowance; each generation spends credits. Developers can use its API instead, paid per generation from a prepaid balance.",
  },
  {
    label: "Cheapest way in",
    higgsfree: "$0: add a provider key and top up its balance by any amount",
    higgsfield: `A Free plan with no monthly credits and selected models only; paid plans from ${starter.plan}, $${starter.monthly}/mo for ${starter.credits} credits`,
  },
  {
    label: "Unused credit",
    higgsfree: "Stays in your provider balance, under that provider's terms",
    higgsfield: "Subscription credits don't roll over; they expire at the end of each credit cycle. Money on the API balance expires after one year.",
  },
  {
    label: "Unlimited generations",
    higgsfree: "No",
    higgsfield: "On selected models with paid plans, on higgsfield.ai and through its MCP in Claude and ChatGPT (not in its CLI, Canvas or Supercomputer)",
  },
  { label: "Own models and tools", higgsfree: "No: higgsfree runs other companies' models", higgsfield: "Yes: Soul, Cinema, Genjutsu and more" },
  { label: "Account", higgsfree: "None. Your keys stay in your browser.", higgsfield: "Required" },
  { label: "Where your work lives", higgsfree: "In your browser; export it all as a zip any time", higgsfield: "In your Higgsfield account" },
  { label: "Source code", higgsfree: "Open (Beerware license); host it yourself on Vercel, Node or Docker", higgsfield: "Not open source" },
];

/**
 * Open-source alternatives, from each project's own README and license file on GitHub, read on the date below. Only
 * projects with an open-source license are listed. Open Higgsfield AI (Anil-matcha) was renamed: its old address
 * redirects to Open Generative AI. No star or model counts: they change daily.
 */
const OPEN_SOURCE_READ_DATE = "22 December 2026";

const OPEN_SOURCE: { name: string; href: string; runs: string; models: string; license: string }[] = [
  {
    name: "higgsfree",
    href: "https://github.com/l-portet/higgsfree",
    runs: "In the browser at higgsfree.com with no account, or on your own host (Vercel, Node, Docker)",
    models: "Cloud models on your own OpenRouter, fal or other provider key. No models on your own GPU.",
    license: "Beerware",
  },
  {
    name: "Open Generative AI (was Open Higgsfield AI)",
    href: "https://github.com/Anil-matcha/Open-Generative-AI",
    runs: "Desktop app, from source, or a hosted version with a free account",
    models: "Cloud models on a Muapi key. The desktop app can also run open models on your own machine.",
    license: "MIT",
  },
  {
    name: "Open Higgsfield (synvia-corp)",
    href: "https://github.com/synvia-corp/Open-Higgsfield",
    runs: "In the browser with no account, desktop app, or Docker",
    models: "Cloud models on a VideoRouter, OpenRouter or Vercel AI Gateway key, or open models on your own GPU",
    license: "MIT",
  },
  {
    name: "Open-Higgsfield (TechBeme)",
    href: "https://github.com/TechBeme/open-higgsfield",
    runs: "On your own host; the public site is a preview of the interface",
    models: "Cloud models on your own Google, Vercel AI Gateway, Magnific, Runware or other provider key",
    license: "MIT",
  },
  {
    name: "ComfyUI",
    href: "https://github.com/Comfy-Org/ComfyUI",
    runs: "On your own computer; you build each workflow from nodes",
    models: "Open models such as Wan and LTX on your own GPU; closed models through optional paid nodes",
    license: "GPL-3.0",
  },
];

export default async function HiggsfieldAlternativePage() {
  const { tables } = await loadClipPrices();
  const seedance = columnRange(findTable(tables, "seedance"), "720");
  const seedanceRow = seedance
    ? `No plan needed: ${formatUsd(seedance.min)} to ${formatUsd(seedance.max)} for a 5-second 720p clip with sound, depending on the provider`
    : "No plan needed: pay per clip";

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          higgsfree is a free, open-source studio for the same kind of models Higgsfield offers: Veo 3.1, Kling 3.0, Seedance 2.5, Nano Banana Pro and more. They
          run on your own OpenRouter, fal or other provider key, and you pay the provider per clip, with no plan and no credits that expire.
        </P>
        <P>higgsfree is an independent project, not affiliated with Higgsfield. It takes no payment and has no accounts.</P>
        <SameNameNote />

        <H2>higgsfree and Higgsfield side by side</H2>
        <div className="mt-4 overflow-x-auto rounded-card border border-border bg-panel">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="w-[22%] px-4 py-3 text-label">
                  <span className="sr-only">Topic</span>
                </th>
                <th scope="col" className="w-[39%] px-4 py-3 text-label">
                  higgsfree
                </th>
                <th scope="col" className="w-[39%] px-4 py-3 text-label">
                  Higgsfield
                </th>
              </tr>
            </thead>
            <tbody>
              {[...ROWS.slice(0, 2), { label: "Seedance 2.5", higgsfree: seedanceRow, higgsfield: seedancePlanRow }, ...ROWS.slice(2)].map((r) => (
                <tr key={r.label} className="border-b border-border align-top last:border-b-0">
                  <th scope="row" className="px-4 py-3 text-body font-medium text-fg">
                    {r.label}
                  </th>
                  <td className="px-4 py-3 text-body text-fg-muted">{r.higgsfree}</td>
                  <td className="px-4 py-3 text-body text-fg-muted">{r.higgsfield}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>
          Higgsfield figures are from <TextLink href="https://higgsfield.ai/pricing">higgsfield.ai/pricing</TextLink>, US prices, read {HIGGSFIELD_SOURCE_DATE};
          they differ by country. API billing is from its <TextLink href={HIGGSFIELD_API_URL}>help page on the API</TextLink>, read {HIGGSFIELD_API_BILLING_DATE}. Yearly prices are paid up front, and Higgsfield shows them as offers below the list price. higgsfree&apos;s per-clip prices
          are on <TextLink href="/pay-per-clip">what one AI video clip costs</TextLink>.
        </Note>

        <H2>Is there a free, open-source alternative to Higgsfield?</H2>
        <P className="mt-4">
          Yes, several. higgsfree, Open Generative AI, Open Higgsfield and ComfyUI are all free to use and open source. The app is free in each case, but the
          models may not be: Veo, Kling and Seedance run in the cloud and are billed per generation to your key, whichever app you use. To pay nothing per clip,
          you need open models and a GPU strong enough to run them.
        </P>
        <div className="mt-4 overflow-x-auto rounded-card border border-border bg-panel">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="w-[24%] px-4 py-3 text-label">
                  Project
                </th>
                <th scope="col" className="w-[30%] px-4 py-3 text-label">
                  Where it runs
                </th>
                <th scope="col" className="w-[33%] px-4 py-3 text-label">
                  Models
                </th>
                <th scope="col" className="w-[13%] px-4 py-3 text-label">
                  License
                </th>
              </tr>
            </thead>
            <tbody>
              {OPEN_SOURCE.map((o) => (
                <tr key={o.href} className="border-b border-border align-top last:border-b-0">
                  <th scope="row" className="px-4 py-3 text-body font-medium text-fg">
                    <TextLink href={o.href}>{o.name}</TextLink>
                  </th>
                  <td className="px-4 py-3 text-body text-fg-muted">{o.runs}</td>
                  <td className="px-4 py-3 text-body text-fg-muted">{o.models}</td>
                  <td className="px-4 py-3 text-body text-fg-muted">{o.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>From each project&apos;s README and license on GitHub, read {OPEN_SOURCE_READ_DATE}. We make higgsfree and haven&apos;t tested the others.</Note>
        <List>
          <li>
            <Strong>Pick ComfyUI</Strong> if you have a strong GPU, want open models with no per-clip bill, and don&apos;t mind building workflows.
          </li>
          <li>
            <Strong>Pick Open Generative AI or Open Higgsfield</Strong> if you want a desktop app, or cloud and local models in one place.
          </li>
          <li>
            <Strong>Pick higgsfree</Strong> if you want to start in the browser with an OpenRouter or fal key you already have, and see each clip&apos;s price
            before you generate. <TextLink href="/">Open the studio</TextLink>.
          </li>
        </List>

        <H2>Is Higgsfield free?</H2>
        <P className="mt-4">
          Higgsfield has {HIGGSFIELD_FREE_PLAN}. Its paid plans add monthly credits and more models, from {starter.plan} at ${starter.monthly} a month
          {seedancePlan
            ? `; Seedance 2.5 starts at ${seedancePlan.plan}, $${seedancePlan.monthly} a month${seedancePlan.annual ? ` or $${seedancePlan.annual} a month billed yearly` : ""}`
            : ""}
          .
        </P>
        <P>
          higgsfree is free and open source, with no plans. What you pay is the provider whose key you use, per clip
          {seedance
            ? `: a 5-second 720p Seedance 2.5 clip with sound costs ${formatUsd(seedance.min)} to ${formatUsd(seedance.max)}, depending on the provider`
            : ""}
          .
        </P>

        <H2>Is there a free Higgsfield API?</H2>
        <P className="mt-4">
          Higgsfield has an API, but its help page and API docs describe no free credits for it. You pay for each generation from a prepaid balance in US
          dollars, with a minimum top-up of ${HIGGSFIELD_API_MIN_TOP_UP}. You don&apos;t need a Higgsfield plan. If you have one, its credits and unlimited generations
          don&apos;t apply to the API. Money you add expires after one year.
        </P>
        <P>
          The API is for developers who call it from their own code. If you want to pay per generation without writing code, higgsfree is a free interface for a
          key you get from another provider, such as OpenRouter or fal. It doesn&apos;t take a Higgsfield API key, and the provider still bills you for what
          you generate.
        </P>
        <P>
          The names are easy to mix up: Open Higgsfield is what Higgsfield calls its API console, at open.higgsfield.ai. The open-source projects with similar
          names in the table above are separate, and each needs a key from the providers listed there to run cloud models.
        </P>
        <Note>
          From Higgsfield&apos;s <TextLink href={HIGGSFIELD_API_URL}>help page on its API</TextLink> and its API docs, read {HIGGSFIELD_API_BILLING_DATE}.
        </Note>

        <H2>How to cancel a Higgsfield subscription</H2>
        <P className="mt-4">
          If you bought your plan from Higgsfield directly, its terms say you cancel on the Payment Setting page of your account, or by emailing
          support@higgsfield.ai from the email address on the account.
        </P>
        <List>
          <li>
            Plans renew on their own at the end of each term, so cancel before the renewal date to avoid the next charge. Higgsfield sends a reminder before
            a yearly plan renews.
          </li>
          <li>
            After you cancel, the plan stays usable until the end of the term you paid for, then stops. The rest of that term isn&apos;t refunded, unless the
            law where you live requires it.
          </li>
          <li>
            The terms allow a refund within 7 days of your first purchase if no credits have been used (or as your local law allows), less a service fee of up
            to 6% where the law permits. Renewals aren&apos;t refunded. Consumers in the EEA and the UK have a right of withdrawal, covered in a separate
            section of the terms.
          </li>
          <li>
            Subscription credits don&apos;t carry over: what&apos;s left expires at the end of each credit cycle. Extra credit packs last 90 days from
            purchase.
          </li>
          <li>Unlimited generations, the 365-day Unlimited offer included, stop when the plan ends.</li>
          <li>Cancelling doesn&apos;t delete your account or the work in it.</li>
        </List>
        <P>
          If you&apos;re leaving because credits expire before you use them, higgsfree has nothing to cancel. You pay the provider for each clip you make
          {seedance
            ? ` (${formatUsd(seedance.min)} to ${formatUsd(seedance.max)} for a 5-second 720p Seedance 2.5 clip with sound, depending on the provider)`
            : ""}
          , and what you don&apos;t spend stays in your provider balance, under that provider&apos;s terms.
        </P>
        <Note>
          From Higgsfield&apos;s <TextLink href={HIGGSFIELD_TERMS_URL}>Terms of Use</TextLink> (last updated {HIGGSFIELD_TERMS_DATE}) and its{" "}
          <TextLink href="https://higgsfield.ai/pricing">pricing page</TextLink>, read {HIGGSFIELD_SOURCE_DATE}. Not legal advice; the terms decide.
        </Note>

        <H2>What a credit costs on Higgsfield</H2>
        <div className="mt-4 overflow-x-auto rounded-card border border-border bg-panel">
          <table className="w-full min-w-[480px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="px-4 py-3 text-label">
                  Plan
                </th>
                <th scope="col" className="px-4 py-3 text-label">
                  Price
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Credits a month
                </th>
                <th scope="col" className="px-4 py-3 text-right text-label">
                  Per credit
                </th>
              </tr>
            </thead>
            <tbody>
              {[...HIGGSFIELD_PLANS, ...HIGGSFIELD_ULTRA_SIZES].map((p) => (
                <tr key={`${p.plan}-${p.credits}`} className="border-b border-border last:border-b-0">
                  <th scope="row" className="px-4 py-2.5 text-body font-medium text-fg">
                    {p.plan}
                  </th>
                  <td className="px-4 py-2.5 text-body text-fg-muted">{p.price}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">{p.credits.toLocaleString("en-US")}</td>
                  <td className="px-4 py-2.5 text-right text-body text-fg-muted tabular-nums">
                    {perCredit(p.monthly, p.credits)}
                    {p.annual ? ` (${perCredit(p.annual, p.credits)} yearly)` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>
          Higgsfield&apos;s pricing page says each model spends its own number of credits per generation, depending on the model, duration and resolution, but
          doesn&apos;t list those numbers: its plan cards only give a rough count of images or videos a month for two models, without the length or
          resolution. Multiply a clip&apos;s credits by the per-credit figure to compare it with a per-clip price.
        </Note>

        <H2>When Higgsfield is the better choice</H2>
        <List>
          <li>
            <Strong>You don&apos;t want to manage API keys.</Strong> Higgsfield is one account and one bill. higgsfree needs a key from at least one provider, and
            an account with that provider.
          </li>
          <li>
            <Strong>You want Higgsfield&apos;s own models and tools</Strong>, such as Soul, Cinema and Genjutsu. higgsfree doesn&apos;t have them.
          </li>
          <li>
            <Strong>You generate a lot.</Strong> Paid plans make selected models unlimited, and a heavy month can cost less than paying per clip.
          </li>
          <li>
            <Strong>You work in a team</Strong> and want seats, shared billing and one library across devices. higgsfree keeps each library in one browser.
          </li>
        </List>

        <H2>When higgsfree is the better choice</H2>
        <List>
          <li>
            <Strong>You make a few clips a month</Strong>, or your usage swings, and you don&apos;t want credits expiring.
          </li>
          <li>
            <Strong>You want Seedance 2.5 without a {seedancePlan ? `$${seedancePlan.monthly}/mo ` : ""}plan</Strong>, or another model Higgsfield&apos;s lower
            tiers lock.
          </li>
          <li>
            <Strong>You already have an OpenRouter or fal key</Strong> and want a real interface on top of it.
          </li>
          <li>
            <Strong>You&apos;d rather keep your work on your own machine</Strong>, or host the studio yourself.
          </li>
        </List>

        <H2>Good to know before you switch</H2>
        <List>
          <li>Your library lives in the browser you use. A private window or another browser starts empty; use Export in Settings to move it.</li>
          <li>Video jobs only progress while a higgsfree tab is open somewhere; closing every tab pauses them until you come back.</li>
          <li>
            The hosted site at higgsfree.com loads Google Analytics and Microsoft Clarity, which records sessions, including on-screen text it doesn&apos;t mask,
            such as saved prompts. Running your own copy avoids both. <TextLink href="https://github.com/l-portet/higgsfree/blob/main/SECURITY.md">SECURITY.md</TextLink>{" "}
            has the details.
          </li>
        </List>

        <GuideLinks className="mt-8" />
      </Article>
    </Page>
  );
}
