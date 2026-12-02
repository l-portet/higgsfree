import type { Metadata } from "next";
import { GuideFooter } from "@/components/content/About";
import { Faq } from "@/components/content/Faq";
import { ModelTable, priceText } from "@/components/content/ModelTable";
import { Article, H1, H2, List, Note, P, Strong, TextLink } from "@/components/content/Prose";
import { Page } from "@/components/layout/Page";
import { cheapestOf, editorRows, type EditorRow } from "@/lib/model-guides";
import { PROVIDER_NAME } from "@/lib/providers";
import type { ProviderId } from "@shared/types";
import { card } from "../meta";
import { formatPriceDate } from "../clip-prices";
import { loadLiveCatalog } from "../live-catalog";

/** Prerendered once per build: the editors on OpenRouter and the prices are the build's. */
export const dynamic = "force-static";

const PATH = "/video-editing";
const TITLE = "Edit a video with a prompt: change what's in a clip and keep its motion";
const DESCRIPTION =
  "Change something in a video clip by describing it, like \"make it snow\" or \"swap the jacket for a red one\", and keep the motion and framing. higgsfree runs FLUX Video Edit, Runway Aleph 2, Kling O3 Edit and more on your own OpenRouter or fal key.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  ...card({ url: PATH, title: `${TITLE} · higgsfree`, description: DESCRIPTION }),
};

/** The example source clip the prices are for. */
const SOURCE_SEC = 5;

const names = (ps: ProviderId[]): string => ps.map((p) => PROVIDER_NAME[p]).join(", ");

/** "3 to 15 s", "Up to 15 s, 50 MB", "Keeps the first 8 s". */
function limits(e: EditorRow): string {
  const s = e.editSource;
  if (!s) return "Not listed";
  const len =
    s.truncates && s.maxSec !== undefined
      ? `Keeps the first ${s.maxSec} s`
      : s.minSec !== undefined && s.maxSec !== undefined
        ? `${s.minSec} to ${s.maxSec} s`
        : s.maxSec !== undefined
          ? `Up to ${s.maxSec} s`
          : s.minSec !== undefined
            ? `At least ${s.minSec} s`
            : undefined;
  return [len, s.maxMb !== undefined ? `${s.maxMb} MB` : undefined].filter(Boolean).join(", ") || "Not listed";
}

function cheapest(e: EditorRow): string {
  const c = cheapestOf(e.prices);
  return c ? `${priceText(c.usd)} on ${c.providers.map((p) => PROVIDER_NAME[p]).join(" or ")}` : "Not listed";
}

export default async function VideoEditingPage() {
  const live = await loadLiveCatalog();
  const builtOn = new Date();
  const editors = editorRows(live.video, SOURCE_SEC, builtOn);
  const keysFor = (p: ProviderId) => editors.filter((e) => e.prices.some((x) => x.provider === p)).map((e) => e.name);
  const onOpenRouter = keysFor("openrouter");
  const onFal = keysFor("fal");
  const known = editors.flatMap((e) => (cheapestOf(e.prices) ? [cheapestOf(e.prices)!.usd] : []));
  const from = known.length > 0 ? Math.min(...known) : undefined;
  const otherKeys = editors.flatMap((e) => {
    const ps = e.prices.map((p) => p.provider).filter((p) => p !== "openrouter" && p !== "fal");
    return ps.length > 0 ? [`${e.name} also runs on a ${ps.map((p) => PROVIDER_NAME[p]).join(" or ")} key`] : [];
  });
  const truncating = editors.filter((e) => e.editSource?.truncates && e.editSource.maxSec !== undefined);

  return (
    <Page>
      <Article>
        <H1>{TITLE}</H1>
        <P className="mt-4">
          Use a video editing model. You give it the clip and say what to change, like &ldquo;make it snow&rdquo;, &ldquo;swap the jacket for a red
          one&rdquo; or &ldquo;remove the car&rdquo;, and it returns the same shot with the change, keeping the clip&apos;s motion and framing. higgsfree runs{" "}
          {editors.length} of them on your own keys: {editors.map((e) => e.name).join(", ")}.
          {from !== undefined ? ` Editing a ${SOURCE_SEC}-second clip costs from ${priceText(from)}.` : ""}
        </P>

        <H2>How to do it in higgsfree</H2>
        <List>
          <li>
            <Strong>Add a key.</Strong> {onOpenRouter.length > 0 ? `An OpenRouter key runs ${onOpenRouter.join(" and ")}; ` : ""}a fal key runs{" "}
            {onFal.join(", ")}. Press <Strong>Add key</Strong> at the top of <TextLink href="/">higgsfree.com</TextLink> and paste it.
          </li>
          <li>
            <Strong>Pick an editor.</Strong> In the video studio, open the model picker: its tabs are Create, Edit and Upscale. Choose Edit, then an
            editor.
          </li>
          <li>
            <Strong>Add the clip.</Strong> Upload the video, or press <Strong>Edit video</Strong> on any clip you made in higgsfree.
          </li>
          <li>
            <Strong>Describe the change and generate.</Strong> Say what should change and what should stay. The price shows before you press Generate.
          </li>
        </List>
        <P>
          The edited clip is as long as the one you give it
          {truncating.length > 0 ? `, except ${truncating.map((e) => `${e.name}, which keeps the first ${e.editSource?.maxSec} seconds`).join(" and ")}` : ""}.
        </P>

        <H2>The editors, and what a {SOURCE_SEC}-second edit costs</H2>
        <ModelTable
          head={["Editor", "Key", "Source clip", `${SOURCE_SEC}-second clip`]}
          rows={editors.map((e) => ({ key: e.id, cells: [e.name, names(e.prices.map((p) => p.provider)), limits(e), cheapest(e)] }))}
        />
        <Note>
          The cheapest provider&apos;s list price for editing a {SOURCE_SEC}-second clip at 720p, from the price lists higgsfree uses, when this page was built
          on {formatPriceDate(builtOn)}. Editors bill by the clip&apos;s length, so a 10-second clip costs about twice as much. &ldquo;Source clip&rdquo; is
          the provider&apos;s limit on the video you give it.
        </Note>

        <H2>Questions</H2>
        <Faq
          items={[
            {
              q: "How do I change something in a video clip but keep the same motion?",
              a: (
                <p>
                  Use a video editing model rather than generating a new clip: it takes your clip and a sentence saying what to change, and keeps the rest. In
                  higgsfree, open the video studio&apos;s model picker, choose an editor on its Edit tab, add the clip, describe the change and press Generate.
                </p>
              ),
            },
            {
              q: "Which key do I need?",
              a: (
                <p>
                  {onOpenRouter.length > 0 ? `${onOpenRouter.join(" and ")} run on an OpenRouter key; ` : ""}
                  {onFal.join(", ")} run on a fal key.{otherKeys.length > 0 ? ` ${otherKeys.join(". ")}.` : ""} See{" "}
                  <TextLink href="/openrouter">using your OpenRouter credits</TextLink> and <TextLink href="/fal">using a fal key</TextLink>.
                </p>
              ),
            },
            {
              q: "How long can the clip be?",
              a: <p>It depends on the editor: the table above lists each provider&apos;s limit on the source video.</p>,
            },
            {
              q: "Do I need a subscription?",
              a: <p>No. higgsfree is free and has no accounts. The provider bills each edit to your balance with it, at its own price.</p>,
            },
          ]}
        />
        <GuideFooter page={PATH} />
      </Article>
    </Page>
  );
}
