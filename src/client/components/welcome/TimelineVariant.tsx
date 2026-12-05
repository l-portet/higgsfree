import type { CSSProperties } from "react";
import { Hourglass } from "lucide-react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";

/** The example quarter: clips made each month, at days of the month (where the dots land). */
const MONTHS: { name: string; days: number[] }[] = [
  { name: "January", days: [2, 6, 10, 13, 17, 21, 25, 29] },
  { name: "February", days: [] },
  { name: "March", days: [5, 12, 19, 26] },
];
const CLIPS = MONTHS.reduce((sum, m) => sum + m.days.length, 0);

const delay = (i: number): CSSProperties => ({ animationDelay: `${120 + i * 90}ms`, animationFillMode: "both" });

/** B: a quarter on a calendar. Higgsfield bills $59 on the 1st whatever you make; higgsfree bills each clip. */
export function TimelineVariant({ n }: VariantProps) {
  const plan = n?.plan.monthly ?? 59;
  const clip = n?.clipOpenRouter;
  const ours = clip !== undefined ? usd(CLIPS * clip) : "per clip";
  return (
    <>
      <DialogTitle>Three months, two bills</DialogTitle>
      <DialogDescription>
        Say you make {CLIPS} Seedance 2.5 clips in a quarter: a busy January, nothing in February, a few in March.
      </DialogDescription>

      <div className="mt-6 overflow-hidden rounded-card border border-border bg-panel">
        {/* Month heads */}
        <div className="grid grid-cols-[repeat(3,1fr)] border-b border-border sm:grid-cols-[96px_repeat(3,1fr)_92px]">
          <div className="hidden sm:block" />
          {MONTHS.map((m) => (
            <div key={m.name} className="border-l border-border px-2.5 py-2 text-label first:border-l-0 sm:first:border-l">
              {m.name}
            </div>
          ))}
          <div className="hidden border-l border-border px-2.5 py-2 text-right text-label sm:block">Total</div>
        </div>

        {/* Higgsfield */}
        <div className="grid grid-cols-[repeat(3,1fr)] border-b border-border sm:grid-cols-[96px_repeat(3,1fr)_92px]">
          <div className="col-span-3 px-3 pt-3 text-[13px] font-medium text-fg sm:col-span-1 sm:py-4">Higgsfield</div>
          {MONTHS.map((m, i) => (
            <div key={m.name} className="relative h-[86px] border-l border-border first:border-l-0 sm:first:border-l">
              <div className="animate-slide-up absolute left-2 top-3 rounded-[6px] bg-danger/15 px-2 py-1 text-[13px] font-semibold text-danger tabular-nums" style={delay(i)}>
                −${plan}
              </div>
              <div className="absolute inset-x-2 bottom-7 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div className="h-full w-full bg-[repeating-linear-gradient(135deg,var(--color-fg-faint)_0_4px,transparent_4px_8px)] opacity-60" />
              </div>
              <div className="absolute bottom-2 right-2 flex items-center gap-1 text-caption text-danger/90">
                <Hourglass size={11} aria-hidden="true" /> credits expire
              </div>
            </div>
          ))}
          <div className="col-span-3 flex items-baseline justify-between border-t border-border px-3 py-2 sm:col-span-1 sm:block sm:border-l sm:border-t-0 sm:py-4 sm:text-right">
            <span className="text-caption sm:hidden">Quarter</span>
            <span className="text-[20px] font-semibold text-fg tabular-nums">${plan * 3}</span>
          </div>
        </div>

        {/* higgsfree */}
        <div className="grid grid-cols-[repeat(3,1fr)] sm:grid-cols-[96px_repeat(3,1fr)_92px]">
          <div className="col-span-3 px-3 pt-3 text-[13px] font-medium text-accent sm:col-span-1 sm:py-4">higgsfree</div>
          {MONTHS.map((m, i) => (
            <div key={m.name} className="relative h-[86px] border-l border-border first:border-l-0 sm:first:border-l">
              <div className="absolute inset-x-2 top-7 h-1.5 rounded-full bg-white/[0.04]">
                {m.days.map((d, j) => (
                  <span
                    key={d}
                    aria-hidden="true"
                    className="animate-pop-in absolute top-1/2 size-2 -translate-x-1/2 sm:size-2.5 -translate-y-1/2 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]"
                    style={{ left: `${(d / 31) * 100}%`, ...delay(3 + i * 4 + j) }}
                  />
                ))}
              </div>
              <div className="absolute bottom-2 left-2 text-caption">
                {m.days.length === 0 ? (
                  <span className="font-medium text-fg">$0, nothing made</span>
                ) : (
                  <>
                    <span className="font-medium text-accent tabular-nums">{clip !== undefined ? usd(m.days.length * clip) : ""}</span> · {m.days.length} clips
                  </>
                )}
              </div>
            </div>
          ))}
          <div className="col-span-3 flex items-baseline justify-between border-t border-border px-3 py-2 sm:col-span-1 sm:block sm:border-l sm:border-t-0 sm:py-4 sm:text-right">
            <span className="text-caption sm:hidden">Quarter</span>
            <span className="text-[20px] font-semibold text-accent tabular-nums">{ours}</span>
          </div>
        </div>
      </div>

      <p className="mt-4 text-meta">
        <span className={cn("font-medium text-danger")}>Dark patterns:</span> the plan bills you in a month you make nothing, prices sit in credits
        rather than dollars, and what you don&apos;t use expires. Here each clip is billed by the provider{clip !== undefined ? `, ${usd(clip)} on OpenRouter` : ""}, and that&apos;s all.
      </p>
    </>
  );
}
