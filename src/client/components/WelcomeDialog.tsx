import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
import { SimpleVariant } from "./welcome/SimpleVariant";
import { LanesSimpleVariant, SplitVariant, SpotlightVariant } from "./welcome/SimpleTakes";

/** Set once the welcome was dismissed in any way: it never shows again in this browser. */
const SEEN = `${STORAGE_PREFIX}welcomeSeen`;
/** The studio views; the guides and comparison pages are read, not used, and never get it. */
const APP_VIEWS = new Set(["/", "/video", "/image"]);
/** Lets the page paint first, so the dialog lands on a site rather than on a blank screen. */
const OPEN_DELAY_MS = 600;
/** Review only: the candidate last picked, so the toggle comes back on it. */
const PICKED = `${STORAGE_PREFIX}welcomeVariant`;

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

/** Design candidates, picked with `?welcome=k` … `?welcome=n`, `?welcome=a` … `?welcome=j` (which also forces the dialog open). K comes first: the default. */
const VARIANTS = {
  k: { name: "Simple", Body: SimpleVariant, width: "max-w-[720px]" },
  l: { name: "Split", Body: SplitVariant, width: "max-w-[760px]" },
  m: { name: "Lanes 2", Body: LanesSimpleVariant, width: "max-w-[760px]" },
  n: { name: "Spotlight", Body: SpotlightVariant, width: "max-w-[780px]" },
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
const IDS = Object.keys(VARIANTS) as VariantId[];

const isVariant = (v: string | null): v is VariantId => v !== null && v in VARIANTS;

function forcedVariant(): VariantId | null {
  const v = new URLSearchParams(window.location.search).get("welcome");
  return isVariant(v) ? v : null;
}

/** The candidate `by` steps away from `from`, going round. */
const step = (from: VariantId, by: number): VariantId => IDS[(IDS.indexOf(from) + by + IDS.length) % IDS.length] ?? from;

/** In the dialog: flips between the candidates without reloading. */
function VariantPicker({ value, onChange }: { value: VariantId; onChange: (v: VariantId) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-1 pr-10 text-caption">
      <span className="mr-1">
        Variant<span className="hidden text-fg-subtle sm:inline"> (← →)</span>
      </span>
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

/**
 * Review only, on the candidates branch: a pill in the top corner (clear of the nav and the composer) that opens the welcome on any candidate, even after
 * it was dismissed, and steps through them.
 */
function VariantToggle({ value, onPick, onOpen }: { value: VariantId; onPick: (v: VariantId) => void; onOpen: () => void }) {
  const arrow = "grid size-7 place-items-center rounded-full text-fg-muted transition-colors hover:bg-white/[0.06] hover:text-fg";
  return (
    <div className="fixed right-3 top-16 z-50 flex sm:right-4 sm:top-4 items-center gap-0.5 rounded-full border border-border bg-surface/95 p-1 text-caption shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur">
      <button type="button" aria-label="Previous welcome variant" onClick={() => onPick(step(value, -1))} className={arrow}>
        <ChevronLeft size={15} />
      </button>
      <button type="button" onClick={onOpen} className="rounded-full px-2 py-1 font-medium text-fg-muted transition-colors hover:bg-white/[0.06] hover:text-fg">
        Welcome <span className="text-accent">{value.toUpperCase()} {VARIANTS[value].name}</span>
      </button>
      <button type="button" aria-label="Next welcome variant" onClick={() => onPick(step(value, 1))} className={arrow}>
        <ChevronRight size={15} />
      </button>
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
  // Mounted client-only (see Shell), so the URL and storage can be read on the first render.
  const [variant, setVariant] = useState<VariantId>(() => {
    const picked = readJson<string>(PICKED, "");
    return forcedVariant() ?? (isVariant(picked) ? picked : "k");
  });

  const eligible = settings !== null && !PROVIDER_IDS.some((p) => settings.keys[p]) && pathname !== null && APP_VIEWS.has(pathname);

  useEffect(() => {
    const v = forcedVariant();
    if (otherDialog || (!v && (!eligible || readJson<string>(SEEN, "")))) return;
    const timer = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [eligible, otherDialog]);

  const n = useMemo(() => (open ? welcomeNumbers() : undefined), [open]);
  const { Body, width, note } = VARIANTS[variant] as Variant;

  const pick = useCallback((v: VariantId) => {
    setVariant(v);
    writeJson(PICKED, v);
    const url = new URL(window.location.href);
    url.searchParams.set("welcome", v);
    window.history.replaceState(null, "", url);
  }, []);

  // ← and → step through the candidates while the dialog is open, unless a control wants the arrows (G's slider).
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [role=tablist]")) return;
      e.preventDefault();
      pick(step(variant, e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, variant, pick]);

  const dismiss = () => {
    writeJson(SEEN, new Date().toISOString());
    setOpen(false);
  };

  return (
    <>
      {!open && pathname !== null && APP_VIEWS.has(pathname) ? (
        <VariantToggle
          value={variant}
          onOpen={() => setOpen(true)}
          onPick={(v) => {
            pick(v);
            setOpen(true);
          }}
        />
      ) : null}
      <Dialog open={open} onOpenChange={(o) => !o && dismiss()}>
        <DialogContent size="xl" className={cn("max-h-[calc(100dvh-32px)] overflow-y-auto sm:p-6", width)}>
          <VariantPicker value={variant} onChange={pick} />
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
    </>
  );
}
