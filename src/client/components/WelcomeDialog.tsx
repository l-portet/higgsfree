import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState, type ComponentType } from "react";
import { cn } from "@/lib/cn";
import { STORAGE_PREFIX } from "@/lib/constants";
import { HIGGSFIELD_SOURCE_DATE } from "@/lib/higgsfield";
import { PROVIDER_IDS } from "@/lib/providers";
import { readJson, writeJson } from "@/lib/storage";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/Dialog";
import { welcomeNumbers, type WelcomeNumbers } from "./welcome/data";
import { SweepVariant } from "./welcome/SweepVariant";
import { BentoVariant } from "./welcome/BentoVariant";
import { DotsVariant } from "./welcome/DotsVariant";
import { LanesVariant } from "./welcome/LanesVariant";
import { CardsVariant } from "./welcome/CardsVariant";
import { FlowVariant } from "./welcome/FlowVariant";
import { ChartVariant } from "./welcome/ChartVariant";
import { StacksVariant } from "./welcome/StacksVariant";
import { TanksVariant } from "./welcome/TanksVariant";
import { RateVariant } from "./welcome/RateVariant";

/** Set once the welcome was dismissed in any way: it never shows again in this browser. */
const SEEN = `${STORAGE_PREFIX}welcomeSeen`;
/** The studio views; the guides and comparison pages are read, not used, and never get it. */
const APP_VIEWS = new Set(["/", "/video", "/image"]);
/** Lets the page paint first, so the dialog lands on a site rather than on a blank screen. */
const OPEN_DELAY_MS = 600;

export interface VariantProps {
  n: WelcomeNumbers | undefined;
}

interface Variant {
  name: string;
  Body: ComponentType<VariantProps>;
  /** Width of the dialog. */
  width: string;
  /** A line for the footer, next to the Higgsfield disclaimer. */
  note?: string;
}

/** Design candidates, picked with `?welcome=a` … `?welcome=j` (which also forces the dialog open). */
const VARIANTS = {
  a: { name: "Sweep", Body: SweepVariant, width: "max-w-[720px]" },
  b: { name: "Bento", Body: BentoVariant, width: "max-w-[760px]" },
  c: { name: "Dots", Body: DotsVariant, width: "max-w-[720px]" },
  d: { name: "Lanes", Body: LanesVariant, width: "max-w-[760px]", note: "Illustration, not to scale." },
  e: { name: "Cards", Body: CardsVariant, width: "max-w-[720px]" },
  f: { name: "Flow", Body: FlowVariant, width: "max-w-[720px]" },
  g: { name: "Chart", Body: ChartVariant, width: "max-w-[720px]" },
  h: { name: "Stacks", Body: StacksVariant, width: "max-w-[720px]" },
  i: { name: "Tanks", Body: TanksVariant, width: "max-w-[720px]", note: "Illustration: how much you use is up to you." },
  j: { name: "Rate", Body: RateVariant, width: "max-w-[720px]" },
} satisfies Record<string, Variant>;
type VariantId = keyof typeof VARIANTS;

function forcedVariant(): VariantId | null {
  const v = new URLSearchParams(window.location.search).get("welcome");
  return v !== null && v in VARIANTS ? (v as VariantId) : null;
}

/** Only with `?welcome=`: flips between the candidates without reloading. */
function VariantPicker({ value, onChange }: { value: VariantId; onChange: (v: VariantId) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-1 pr-10 text-caption">
      <span className="mr-1">Variant</span>
      {(Object.keys(VARIANTS) as VariantId[]).map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={cn(
            "rounded-full border px-2 py-0.5 font-medium transition-colors",
            id === value ? "border-accent/50 bg-accent/10 text-accent" : "border-border text-fg-subtle hover:text-fg",
          )}
        >
          {id.toUpperCase()} <span className="opacity-70">{VARIANTS[id].name}</span>
        </button>
      ))}
    </div>
  );
}

/** Shown once, on a first visit to the studio with no key: how higgsfree differs from Higgsfield, and a button to add a key. */
export function WelcomeDialog() {
  const pathname = usePathname();
  const settings = useSettings((s) => s.settings);
  const otherDialog = useUi((s) => s.keyPrompt !== null || s.settings !== null || s.lightbox !== null);
  const openSettings = useUi((s) => s.openSettings);
  const [open, setOpen] = useState(false);
  const [variant, setVariant] = useState<VariantId>("a");
  const [forced, setForced] = useState(false);

  const eligible = settings !== null && !PROVIDER_IDS.some((p) => settings.keys[p]) && pathname !== null && APP_VIEWS.has(pathname);

  useEffect(() => {
    const v = forcedVariant();
    if (v) {
      setVariant(v);
      setForced(true);
    }
    if (otherDialog || (!v && (!eligible || readJson<string>(SEEN, "")))) return;
    const timer = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [eligible, otherDialog]);

  const n = useMemo(() => (open ? welcomeNumbers() : undefined), [open]);
  const { Body, width, note } = VARIANTS[variant] as Variant;

  const pick = (v: VariantId) => {
    setVariant(v);
    const url = new URL(window.location.href);
    url.searchParams.set("welcome", v);
    window.history.replaceState(null, "", url);
  };

  const dismiss = () => {
    writeJson(SEEN, new Date().toISOString());
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && dismiss()}>
      <DialogContent size="xl" className={cn("max-h-[calc(100dvh-32px)] overflow-y-auto sm:p-6", width)}>
        {forced ? <VariantPicker value={variant} onChange={pick} /> : null}
        {/* Keyed so each candidate starts its motion from the top when picked. */}
        <Body key={variant} n={n} />
        {/* On a phone the picture pushes the buttons below the fold: the footer sticks to the bottom while the rest scrolls. */}
        <div className="sticky -bottom-5 z-40 -mx-5 -mb-5 mt-5 flex flex-col-reverse gap-3 border-t border-border bg-surface px-5 pb-5 pt-3 sm:static sm:m-0 sm:mt-6 sm:flex-row sm:items-center sm:border-0 sm:bg-transparent sm:p-0">
          <p className="text-caption sm:mr-auto">
            Not affiliated with Higgsfield. Its prices as of {HIGGSFIELD_SOURCE_DATE}.{note ? ` ${note}` : ""}{" "}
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
