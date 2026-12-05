import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState, type ReactNode } from "react";
import { ArrowDown, Check, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { STORAGE_PREFIX } from "@/lib/constants";
import { HIGGSFIELD_SOURCE_DATE, higgsfieldMonthlyRange } from "@/lib/higgsfield";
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

function Node({ title, sub, tone }: { title: ReactNode; sub: ReactNode; tone?: "us" }) {
  return (
    <div className={cn("rounded-control border px-2.5 py-2 text-center", tone === "us" ? "border-accent/30 bg-accent/[0.06]" : "border-border-strong bg-inset")}>
      <div className="text-[13px] font-medium leading-[18px] text-fg">{title}</div>
      <div className="mt-0.5 text-caption">{sub}</div>
    </div>
  );
}

/** One leg of the money's path: a line down, what is paid, an arrow. `grow` stretches it so both columns end level. */
function Edge({ label, tone, grow }: { label: ReactNode; tone?: "us"; grow?: boolean }) {
  const line = cn("min-h-2 w-px flex-1", tone === "us" ? "bg-accent/40" : "bg-border-strong");
  return (
    <div aria-hidden={label ? undefined : true} className={cn("flex flex-col items-center gap-1 py-1", grow && "flex-1")}>
      <span className={line} />
      {label ? <span className={cn("max-w-[180px] text-center text-caption", tone === "us" && "text-accent")}>{label}</span> : null}
      <span className={line} />
      <ArrowDown size={12} strokeWidth={2.25} aria-hidden="true" className={cn("-mt-1.5", tone === "us" ? "text-accent/70" : "text-fg-faint")} />
    </div>
  );
}

function Points({ items, tone }: { items: string[]; tone?: "us" }) {
  const Icon = tone === "us" ? Check : X;
  return (
    <ul className="mt-3 space-y-1.5 border-t border-border pt-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-1.5 text-meta">
          <Icon size={13} strokeWidth={2.25} aria-hidden="true" className={cn("mt-px shrink-0", tone === "us" ? "text-accent" : "text-fg-faint")} />
          {item}
        </li>
      ))}
    </ul>
  );
}

function Column({ name, tone, children }: { name: string; tone?: "us"; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn("flex flex-col rounded-card border p-3", tone === "us" ? "border-accent/20 bg-panel" : "border-border bg-panel")}>
      <h3 id={id} className={cn("text-label", tone === "us" && "text-accent")}>
        {name}
      </h3>
      {children}
    </section>
  );
}

/**
 * Shown once, on a first visit to the studio with no key: where the money goes on Higgsfield and here, side by
 * side, and one button to add a key. Higgsfield facts come from /higgsfield-alternative, which cites them.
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

  const dismiss = () => {
    writeJson(SEEN, new Date().toISOString());
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && dismiss()}>
      <DialogContent size="lg" className="max-h-[calc(100dvh-32px)] max-w-[600px] overflow-y-auto sm:p-6">
        <DialogTitle>How higgsfree works</DialogTitle>
        <DialogDescription>
          The same AI models, on your own API key. You pay the provider directly, at its price, and higgsfree takes nothing.
        </DialogDescription>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Column name="Higgsfield">
            <div className="mt-3 flex flex-1 flex-col">
              <Node title="You" sub="pick a plan" />
              <Edge label={higgsfieldMonthlyRange()} />
              <Node title="Higgsfield" sub="turns it into credits and sets the price" />
              <Edge label="" />
              <Node title="AI model" sub="Veo, Kling, Seedance…" />
            </div>
            <Points items={["Credits expire each cycle", "Some models need a pricier plan", "Clip prices in credits, not dollars"]} />
          </Column>

          <Column name="higgsfree" tone="us">
            <div className="mt-3 flex flex-1 flex-col">
              <Node title="You, in higgsfree" sub="free, with your own key" tone="us" />
              <Edge label="per clip, at the provider's list price" tone="us" grow />
              <Node title="AI model" sub="via OpenRouter, fal and others" tone="us" />
            </div>
            <Points tone="us" items={["No plan, nothing expires", "Top up any amount", "See the price before you generate"]} />
          </Column>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
          <p className="text-caption sm:mr-auto">
            Not affiliated with Higgsfield. Its prices as of {HIGGSFIELD_SOURCE_DATE};{" "}
            <Link href="/higgsfield-alternative" onClick={dismiss} className="font-medium text-fg-muted underline-offset-4 hover:text-fg hover:underline">
              full comparison
            </Link>
            .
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
