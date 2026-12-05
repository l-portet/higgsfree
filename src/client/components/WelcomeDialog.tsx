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
import { ReceiptsVariant } from "./welcome/ReceiptsVariant";
import { TimelineVariant } from "./welcome/TimelineVariant";
import { CalculatorVariant } from "./welcome/CalculatorVariant";
import { MachinesVariant } from "./welcome/MachinesVariant";
import { StepsVariant } from "./welcome/StepsVariant";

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
  Body: ComponentType<VariantProps>;
  /** Width of the dialog. */
  width: string;
  /** A line for the footer, next to the Higgsfield disclaimer. */
  note?: string;
}

/** Design candidates, picked with `?welcome=a` … `?welcome=e` (which also forces the dialog open). */
const VARIANTS = {
  a: { Body: ReceiptsVariant, width: "max-w-[660px]" },
  b: { Body: TimelineVariant, width: "max-w-[760px]", note: "An example quarter." },
  c: { Body: CalculatorVariant, width: "max-w-[620px]" },
  d: { Body: MachinesVariant, width: "max-w-[820px]", note: "Illustration, not to scale." },
  e: { Body: StepsVariant, width: "max-w-[760px]" },
} satisfies Record<string, Variant>;
type VariantId = keyof typeof VARIANTS;

function forcedVariant(): VariantId | null {
  const v = new URLSearchParams(window.location.search).get("welcome");
  return v !== null && v in VARIANTS ? (v as VariantId) : null;
}

/** Shown once, on a first visit to the studio with no key: how higgsfree differs from Higgsfield, and a button to add a key. */
export function WelcomeDialog() {
  const pathname = usePathname();
  const settings = useSettings((s) => s.settings);
  const otherDialog = useUi((s) => s.keyPrompt !== null || s.settings !== null || s.lightbox !== null);
  const openSettings = useUi((s) => s.openSettings);
  const [open, setOpen] = useState(false);
  const [variant, setVariant] = useState<VariantId>("a");

  const eligible = settings !== null && !PROVIDER_IDS.some((p) => settings.keys[p]) && pathname !== null && APP_VIEWS.has(pathname);

  useEffect(() => {
    const forced = forcedVariant();
    if (forced) setVariant(forced);
    if (otherDialog || (!forced && (!eligible || readJson<string>(SEEN, "")))) return;
    const timer = window.setTimeout(() => setOpen(true), OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [eligible, otherDialog]);

  const n = useMemo(() => (open ? welcomeNumbers() : undefined), [open]);
  const { Body, width, note } = VARIANTS[variant] as Variant;

  const dismiss = () => {
    writeJson(SEEN, new Date().toISOString());
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && dismiss()}>
      <DialogContent size="xl" className={cn("max-h-[calc(100dvh-32px)] overflow-y-auto sm:p-6", width)}>
        <Body n={n} />
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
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
