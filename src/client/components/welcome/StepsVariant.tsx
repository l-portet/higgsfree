import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";

function Step({ n, icon, title, children }: { n: number; icon: string; title: string; children: string }) {
  return (
    <li className="flex gap-3 sm:flex-col sm:gap-0">
      <div className="relative size-[76px] shrink-0 overflow-hidden rounded-card border border-border bg-[#09090b] sm:aspect-square sm:size-auto">
        <img src={icon} alt="" width={320} height={320} className="size-full object-cover" draggable={false} />
        <span className="absolute left-2 top-2 grid size-5 place-items-center rounded-full bg-white/10 text-[11px] font-semibold text-fg tabular-nums backdrop-blur-sm">
          {n}
        </span>
      </div>
      <div className="min-w-0 sm:mt-3">
        <div className="text-[14px] font-semibold text-fg">{title}</div>
        <p className="mt-0.5 text-meta">{children}</p>
      </div>
    </li>
  );
}

/** E: the three steps, each with a 3D icon, then one line against Higgsfield. */
export function StepsVariant({ n }: VariantProps) {
  const clip = n ? `about ${usd(n.clipOpenRouter)} for a Seedance 2.5 clip on OpenRouter` : "at its own price";
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>Three steps, then you pay only for what you make.</DialogDescription>

      <ol className="mt-5 grid gap-4 sm:grid-cols-3 sm:gap-3">
        <Step n={1} icon="/welcome/icon-key.webp" title="Get a key">
          From OpenRouter, fal or another provider, on your own account.
        </Step>
        <Step n={2} icon="/welcome/icon-browser.webp" title="Add it here">
          It stays in this browser. There is no higgsfree account.
        </Step>
        <Step n={3} icon="/welcome/icon-clip.webp" title="Generate">
          {`The provider bills you per clip: ${clip}.`}
        </Step>
      </ol>

      <div className="mt-5 grid overflow-hidden rounded-card border border-border sm:grid-cols-2">
        <div className="bg-danger/[0.05] p-3">
          <div className="text-label text-danger">Higgsfield&apos;s dark patterns</div>
          <p className="mt-1 text-meta">
            {n ? `$${n.plan.monthly} a month` : "A monthly plan"} before Seedance 2.5 unlocks, prices in credits, and credits that expire each cycle.
          </p>
        </div>
        <div className="border-t border-border bg-accent/[0.04] p-3 sm:border-l sm:border-t-0">
          <div className="text-label text-accent">higgsfree</div>
          <p className="mt-1 text-meta">No plan, no credits, no fee. The provider&apos;s price, nothing on top.</p>
        </div>
      </div>
    </>
  );
}
