import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Check } from "lucide-react";
import { CLIP_TABLES, clipPriceTables, columnRange, findTable } from "@/lib/clip-prices";
import { cn } from "@/lib/cn";
import { STORAGE_PREFIX } from "@/lib/constants";
import { formatUsd } from "@/lib/format";
import { HIGGSFIELD_SEEDANCE_PLAN, HIGGSFIELD_SOURCE_DATE, higgsfieldPlan } from "@/lib/higgsfield";
import { PROVIDER_IDS } from "@/lib/providers";
import { readJson, writeJson } from "@/lib/storage";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/Dialog";

/** Set once the welcome was dismissed in any way: it never shows again in this browser. */
const SEEN = `${STORAGE_PREFIX}welcomeSeen`;
/** The studio views; the guides and comparison pages are read, not used, and never get it. */
const APP_VIEWS = new Set(["/", "/video", "/image"]);
/** Lets the page paint first, so the dialog lands on a site rather than on a blank screen. */
const OPEN_DELAY_MS = 600;

type Tone = "them" | "gate" | "us";

/**
 * What one 5-second 720p Seedance 2.5 clip with sound costs across the providers, from the same tables as
 * /pay-per-clip (curated prices: no live OpenRouter catalog here). Undefined rather than a throw: this runs on
 * every first visit, and the dialog reads fine without the figure.
 */
function seedanceRange(): { min: number; max: number } | undefined {
  try {
    const tables = clipPriceTables(undefined, new Date(), CLIP_TABLES.filter((t) => t.id === "seedance"));
    return columnRange(findTable(tables, "seedance"), "720");
  } catch {
    return undefined;
  }
}

/** "$1.05–2.84", or one price when every provider agrees. */
const priceRange = ({ min, max }: { min: number; max: number }): string =>
  min === max ? formatUsd(min) : `${formatUsd(min)}–${formatUsd(max).slice(1)}`;

function Badge({ n, className }: { n: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-grid size-[15px] shrink-0 place-items-center rounded-full bg-danger/15 text-[10px] font-semibold leading-none text-danger tabular-nums", className)}
    >
      {n}
    </span>
  );
}

function Node({ title, sub, tone = "them", badge }: { title: string; sub?: string; tone?: Tone; badge?: number }) {
  return (
    <div
      className={cn(
        "relative w-full rounded-control border px-2 py-1.5 text-center",
        tone === "us" ? "border-accent/30 bg-accent/[0.06]" : tone === "gate" ? "border-danger/30 bg-danger/[0.06]" : "border-border-strong bg-inset",
      )}
    >
      <div className="text-[13px] font-medium leading-[18px] text-fg">{title}</div>
      {sub ? <div className="text-caption">{sub}</div> : null}
      {badge ? <Badge n={badge} className="absolute -right-1.5 -top-1.5" /> : null}
    </div>
  );
}

/** Money running down: `full` is everything you pay, `thin` what is left of it after Higgsfield. */
function Pipe({ tone = "them", size = "full", className }: { tone?: Tone; size?: "full" | "thin"; className?: string }) {
  const thin = size === "thin";
  return (
    <span
      aria-hidden="true"
      style={{ "--flow-dot": thin ? "2px" : "3.5px", "--flow-gap": thin ? "24px" : "12px" } as CSSProperties}
      className={cn(
        "flow-down block shrink-0 rounded-full",
        thin ? "w-1.5 bg-white/[0.03]" : "w-3 bg-white/[0.05]",
        tone === "us" ? "text-accent" : "text-fg-muted",
        className,
      )}
    />
  );
}

/**
 * Money draining off the pipe under Higgsfield, angled down and out: what it keeps (markup), and credits that
 * expire (fading to nothing). The label sits at the outer end.
 */
function Leak({ side, label, badge, fade }: { side: "left" | "right"; label: string; badge?: number; fade?: boolean }) {
  const left = side === "left";
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1 h-2 w-[calc(50%-18px)]",
          left ? "right-1/2 mr-1.5 origin-right -rotate-[18deg]" : "left-1/2 ml-1.5 origin-left rotate-[18deg]",
        )}
      >
        <span
          className={cn(
            "flow-side block size-full rounded-full",
            left && "-scale-x-100",
            fade ? "text-fg-faint [mask-image:linear-gradient(to_right,#000_10%,transparent_95%)]" : "text-danger/80",
          )}
        />
      </span>
      <span className={cn("absolute top-10 flex items-center gap-1 text-caption", left ? "left-0" : "right-0 text-danger")}>
        {left && badge ? <Badge n={badge} /> : null}
        {label}
        {!left && badge ? <Badge n={badge} /> : null}
      </span>
    </>
  );
}

function Column({ name, tone, children }: { name: string; tone: Tone; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col rounded-card border bg-panel p-3", tone === "us" ? "border-accent/20" : "border-border")}>
      <h3 id={id} className={cn("text-label", tone === "us" && "text-accent")}>
        {name}
      </h3>
      {children}
    </section>
  );
}

function Headline({ price, unit, caption, badge }: { price: string; unit: string; caption: string; badge?: number }) {
  return (
    <div className="mt-2">
      <p className="flex flex-wrap items-baseline gap-x-1">
        <span className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-fg tabular-nums sm:text-[26px]">{price}</span>
        <span className="text-meta">{unit}</span>
      </p>
      <p className="mt-0.5 flex items-start gap-1 text-caption">
        {caption}
        {badge ? <Badge n={badge} className="mt-px" /> : null}
      </p>
    </div>
  );
}

function List({ title, tone, items }: { title: string; tone: Tone; items: string[] }) {
  return (
    <div className="mt-3 border-t border-border pt-3">
      <h4 className={cn("text-label", tone === "us" ? "text-accent" : "text-danger")}>{title}</h4>
      <ul className="mt-2 space-y-1.5">
        {items.map((item, i) => (
          <li key={item} className="flex items-start gap-1.5 text-meta">
            {tone === "us" ? <Check size={13} strokeWidth={2.25} aria-hidden="true" className="mt-px shrink-0 text-accent" /> : <Badge n={i + 1} className="mt-px" />}
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Shown once, on a first visit to the studio with no key: where the money goes on Higgsfield and here, side by
 * side, with what one Seedance 2.5 clip takes on each, and one button to add a key. Higgsfield facts come from
 * lib/higgsfield.ts, which /higgsfield-alternative also quotes and sources.
 */
export function WelcomeDialog() {
  const pathname = usePathname();
  const settings = useSettings((s) => s.settings);
  const otherDialog = useUi((s) => s.keyPrompt !== null || s.settings !== null || s.lightbox !== null);
  const openSettings = useUi((s) => s.openSettings);
  const [open, setOpen] = useState(false);

  const eligible = settings !== null && !PROVIDER_IDS.some((p) => settings.keys[p]) && pathname !== null && APP_VIEWS.has(pathname);

  useEffect(() => {
    if (!eligible || otherDialog || readJson<string>(SEEN, "")) return;
    const timer = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [eligible, otherDialog]);

  const plan = higgsfieldPlan(HIGGSFIELD_SEEDANCE_PLAN);
  const clip = useMemo(() => (open ? seedanceRange() : undefined), [open]);
  const headlines = plan !== undefined && clip !== undefined;

  const dismiss = () => {
    writeJson(SEEN, new Date().toISOString());
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && dismiss()}>
      <DialogContent size="lg" className="max-h-[calc(100dvh-32px)] max-w-[600px] overflow-y-auto sm:p-6">
        <DialogTitle>Where your money goes</DialogTitle>
        <DialogDescription>Same AI models. Higgsfield sells you a plan; higgsfree runs on your own key and takes nothing.</DialogDescription>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Column name="Higgsfield" tone="them">
            {headlines ? <Headline price={`$${plan.monthly}`} unit="/month" caption={`${plan.plan} plan, the first with Seedance 2.5`} badge={1} /> : null}
            <div className="mt-4 flex flex-1 flex-col items-center">
              <Node title="You" sub="pay for a plan" />
              <Pipe className="h-9" />
              <Node title="Higgsfield" sub="turns it into credits" tone="gate" badge={2} />
              <div className="relative flex min-h-[80px] w-full flex-1 justify-center">
                <Pipe size="thin" className="h-full" />
                <Leak side="left" label="expired" badge={3} fade />
                <Leak side="right" label="markup" />
              </div>
              <Node title="AI model" sub="Veo, Kling, Seedance…" />
            </div>
            <List title="Dark patterns" tone="them" items={["Better models behind bigger plans", "Prices in credits, not dollars", "Unused credits expire each cycle"]} />
          </Column>

          <Column name="higgsfree" tone="us">
            {headlines ? <Headline price={priceRange(clip)} unit="/clip" caption="one Seedance 2.5 clip, 5 s, 720p, at the provider's price" /> : null}
            <div className="mt-4 flex flex-1 flex-col items-center">
              <Node title="You" sub="with your own key" tone="us" />
              <div className="relative flex min-h-[64px] w-full flex-1 justify-center">
                <Pipe tone="us" className="h-full" />
                <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-accent/30 bg-panel px-2 py-0.5 text-caption text-accent">
                  100% to the provider
                </span>
              </div>
              <Node title="AI model" sub="via OpenRouter, fal…" tone="us" />
            </div>
            <List title="What you get" tone="us" items={["The provider's price, nothing on top", "Pay per clip, nothing expires", "See the price before you generate"]} />
          </Column>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <p className="text-caption sm:mr-auto">
            Not affiliated with Higgsfield. Its prices as of {HIGGSFIELD_SOURCE_DATE}. Illustration, not to scale.{" "}
            <Link href="/higgsfield-alternative" onClick={dismiss} className="font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline">
              Full comparison
            </Link>
          </p>
          <div className="flex items-center justify-end gap-2">
            <DialogClose asChild>
              <Button variant="ghost">Look around</Button>
            </DialogClose>
            <Button
              variant="primary"
              className="font-semibold"
              onClick={() => {
                dismiss();
                openSettings("keys");
              }}
            >
              Add your key
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
