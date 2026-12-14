import { Fragment, type ReactNode } from "react";
import { IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import { formatUsd } from "@/lib/format";
import type { FaqItem } from "./Faq";
import { Article, H2, Note, P, Strong, TextLink } from "./Prose";

/*
 * The pieces the plain-text About sections share (home page, `/image`): the section itself and the answers that
 * don't depend on the page. Server Components, so all of it is in the prerendered HTML.
 */

/**
 * A plain-text section under a client-rendered view. The view renders in the browser (it reads the library out of
 * IndexedDB), so without this the prerendered page holds no text. Same HTML for every visitor.
 */
export function AboutSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mx-auto mt-40 w-full max-w-[1400px] px-4 sm:px-6">
      <Article className="border-t border-border pt-10">
        <H2 id={id} className="mt-0">
          {title}
        </H2>
        {children}
      </Article>
    </section>
  );
}

/** "$0.03 to $0.15". */
export const priceRange = (r: { min: number; max: number } | undefined): string => (r ? `${formatUsd(r.min)} to ${formatUsd(r.max)}` : "a price that varies");

/** The catalog's size, counted like the README: upscalers and hidden entries aside. */
export function modelCounts(): { image: number; video: number; videoEditors: number } {
  const video = VIDEO_MODELS.filter((m) => !m.caps.upscale && !m.hidden);
  return {
    image: IMAGE_MODELS.filter((m) => !m.caps.upscale).length,
    video: video.length,
    videoEditors: video.filter((m) => m.caps.videoEdit).length,
  };
}

export const FAQ_ACCOUNT: FaqItem = {
  q: "Do I need an account or a subscription?",
  a: (
    <p>
      No account with higgsfree, and no subscription. You need an account and a key with at least one provider (OpenRouter is the simplest: one key for
      many models), and you top up its balance.
    </p>
  ),
};

export const FAQ_HIGGSFIELD: FaqItem = {
  q: "How is higgsfree different from Higgsfield?",
  a: (
    <p>
      Higgsfield is a subscription service with its own models and tools, and credits that expire each cycle. higgsfree is open source, has no plans or
      credits, and runs other providers&apos; models on your own keys at their prices. It&apos;s not affiliated with Higgsfield.{" "}
      <TextLink href="/higgsfield-alternative">The full comparison</TextLink>.
    </p>
  ),
};

/** Where keys and the library go; `what` names the page's media ("videos", "images"). */
export function faqKeysAndData(what: string): FaqItem {
  return {
    q: `Where do my keys and ${what} go?`,
    a: (
      <>
        <p>
          Your keys are stored in this browser and sent only to their provider. Your library (every image and clip) stays in this browser&apos;s storage, and
          you can export it as a zip.
        </p>
        <p>
          Two exceptions: ByteDance&apos;s, Replicate&apos;s and Wivy&apos;s APIs refuse browser calls, so those requests pass through higgsfree&apos;s server,
          which forwards them and keeps nothing. And the hosted site loads Google Analytics and Microsoft Clarity, which records sessions, including on-screen text it
          doesn&apos;t mask, such as saved prompts. Run your own copy to avoid both; see{" "}
          <TextLink href="https://github.com/l-portet/higgsfree/blob/main/SECURITY.md">SECURITY.md</TextLink>.
        </p>
      </>
    ),
  };
}

export const FAQ_SELF_HOST: FaqItem = {
  q: "Can I host it myself?",
  a: (
    <p>
      Yes. It&apos;s a normal Next.js app: one click on Vercel, <code className="text-mono">pnpm build && pnpm start</code> on any Node host, or Docker. The
      license is Beerware.
    </p>
  ),
};

/** The guide pages, linked from the About sections and from each other. */
export const GUIDES: readonly { href: string; label: string }[] = [
  { href: "/openrouter", label: "Use your OpenRouter credits for images and video" },
  { href: "/fal", label: "Use a fal API key without code" },
  { href: "/video-editing", label: "Edit a video with a prompt" },
  { href: "/motion-control", label: "Make a photo move like a reference video" },
];

/** "Guides: … · …", leaving out the page it sits on. */
export function GuideLinks({ exclude, className }: { exclude?: string; className?: string }) {
  return (
    <Note className={className}>
      Guides:{" "}
      {GUIDES.filter((g) => g.href !== exclude).map((g, i) => (
        <Fragment key={g.href}>
          {i > 0 ? " · " : null}
          <TextLink href={g.href}>{g.label}</TextLink>
        </Fragment>
      ))}
    </Note>
  );
}

/** The last lines of a guide page. */
export function GuideFooter({ page }: { page: string }) {
  return (
    <>
      <GuideLinks exclude={page} className="mt-8" />
      <Note>
        <Strong>higgsfree</Strong> is an independent, open-source project, not affiliated with Higgsfield, OpenRouter or fal.{" "}
        <TextLink href="https://github.com/l-portet/higgsfree">Source on GitHub</TextLink>.
      </Note>
    </>
  );
}

/**
 * AI answers mix higgsfree up with an unrelated GitHub project of the same name (a talking-avatar pipeline): say in
 * plain words which higgsfree this is, so an engine can quote it.
 */
export function SameNameNote() {
  return (
    <P>
      It&apos;s not the talking-avatar pipeline also called higgsfree on GitHub (kunal12203/higgsfree), an unrelated project. This higgsfree is the web
      studio at higgsfree.com, with its source at <TextLink href="https://github.com/l-portet/higgsfree">github.com/l-portet/higgsfree</TextLink>.
    </P>
  );
}
