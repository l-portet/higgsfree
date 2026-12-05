import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";

const MAX_CLIPS = 80;
const START_CLIPS = 8;

function Bar({ label, sub, amount, width, tone, mark }: { label: string; sub: string; amount: string; width: number; tone: "them" | "us"; mark?: { at: number; label: string } }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className={cn("text-[13px] font-medium", tone === "us" ? "text-accent" : "text-fg")}>{label}</span>
        <span className={cn("text-[22px] font-semibold tracking-[-0.02em] tabular-nums", tone === "us" ? "text-accent" : "text-fg")}>{amount}</span>
      </div>
      <div className="relative mt-1.5 h-3 rounded-full bg-white/[0.05]">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-out",
            tone === "us" ? "bg-accent shadow-[0_0_14px_color-mix(in_srgb,var(--color-accent)_50%,transparent)]" : "bg-[repeating-linear-gradient(135deg,#7d4b48_0_6px,#6a3f3c_6px_12px)]",
          )}
          style={{ width: `${Math.max(width, 1.5)}%` }}
        />
        {mark ? (
          <span aria-hidden="true" className="absolute -inset-y-1 w-px border-l border-dashed border-fg-subtle" style={{ left: `${mark.at}%` }}>
            <span className="absolute left-1.5 top-full mt-0.5 whitespace-nowrap text-[10px] text-fg-subtle">{mark.label}</span>
          </span>
        ) : null}
      </div>
      <div className={cn("text-caption", mark ? "mt-5" : "mt-1")}>{sub}</div>
    </div>
  );
}

/** C: a slider for clips a month, and both monthly bills as bars. Past the crossover it says the plan can cost less. */
export function CalculatorVariant({ n }: VariantProps) {
  const [clips, setClips] = useState(START_CLIPS);
  const id = useId();
  const plan = n?.plan.monthly ?? 59;
  const clip = n?.clipOpenRouter ?? 1.16;
  const ours = clips * clip;
  const scale = Math.max(plan, MAX_CLIPS * clip);
  const crossover = Math.ceil(plan / clip);
  const saving = plan - ours;

  return (
    <>
      <DialogTitle>What would you pay?</DialogTitle>
      <DialogDescription>Seedance 2.5 clips, 5 seconds at 720p. Slide to a usual month.</DialogDescription>

      <div className="mt-6 rounded-card border border-border bg-panel p-4 sm:p-5">
        <label htmlFor={id} className="flex items-baseline justify-between">
          <span className="text-label">Clips a month</span>
          <span className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-fg tabular-nums">{clips}</span>
        </label>
        <input
          id={id}
          type="range"
          min={0}
          max={MAX_CLIPS}
          value={clips}
          onChange={(e) => setClips(Number(e.target.value))}
          className="mt-3 h-2 w-full cursor-pointer accent-[var(--color-accent)]"
        />
        <div className="mt-1 flex justify-between text-caption tabular-nums">
          <span>0</span>
          <span>{MAX_CLIPS}</span>
        </div>

        <div className="mt-5 space-y-4">
          <Bar
            label="Higgsfield"
            sub={`${n?.plan.plan ?? "Plus"} plan, the first with Seedance 2.5. The same bill at 0 clips.`}
            amount={usd(plan)}
            width={(plan / scale) * 100}
            tone="them"
          />
          <Bar label="higgsfree" sub={`${clips} × ${usd(clip)} at OpenRouter's price, and higgsfree adds nothing.`} amount={usd(ours)} width={(ours / scale) * 100} tone="us" mark={{ at: (plan / scale) * 100, label: `${crossover} clips: same bill` }} />
        </div>
      </div>

      <p className="mt-3 text-caption">
        <span className="font-medium text-danger">Dark patterns</span> on the plan side: a bill in months you make nothing, prices in credits rather than
        dollars, and credits that expire each cycle.
      </p>

      <p aria-live="polite" className="mt-3 text-[14px] leading-[1.5] text-fg-muted">
        {saving > 0 ? (
          <>
            You&apos;d keep <span className="font-semibold text-accent tabular-nums">{usd(saving)}</span> a month
            {clips === 0 ? ", in a month you make nothing" : ""}. No plan, and no credits that expire at the end of it.
          </>
        ) : (
          <>
            Past about {crossover} clips a month, the {n?.plan.plan ?? "Plus"} plan can cost less, if its {n?.plan.credits.toLocaleString("en-US") ?? "1,200"} credits
            cover them: Higgsfield doesn&apos;t publish credits per clip.
          </>
        )}
      </p>
    </>
  );
}
