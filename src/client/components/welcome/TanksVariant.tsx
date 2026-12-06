import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { DOT_GRID, DarkPatternsRow, useReducedMotion, type Side } from "./parts";

/** One loop of every animation here: a month and a bit, the month ending at 66% (see `welcome-tank-*`). */
const LOOP = "8s";
const MONTH_END = 66;

/** `name` runs on the shared loop; with reduced motion the element sits still on `still` instead. */
function anim(name: string, reduced: boolean, still: CSSProperties): CSSProperties {
  return reduced ? still : { animation: `${name} ${LOOP} linear infinite` };
}

function Tank({ side, reduced }: { side: Side; reduced: boolean }) {
  const them = side === "them";
  return (
    <div className="relative">
      <div className="relative h-[150px] w-[92px] overflow-hidden rounded-[16px] border border-white/10 bg-black/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div
          className={cn(
            "absolute inset-1 origin-bottom rounded-[12px]",
            them
              ? "bg-[linear-gradient(180deg,rgba(252,165,165,0.55),rgba(248,113,113,0.22))] shadow-[inset_0_2px_0_rgba(255,255,255,0.25)]"
              : "bg-[linear-gradient(180deg,rgba(93,253,140,0.6),rgba(93,253,140,0.2))] shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_0_24px_rgba(93,253,140,0.25)]",
          )}
          style={anim(them ? "welcome-tank-them" : "welcome-tank-us", reduced, { transform: `scaleY(${them ? 0.42 : 0.48})` })}
        />
        {/* Glass: a highlight down the left, a scale down the right. */}
        <span aria-hidden="true" className="absolute inset-y-2 left-2 w-1.5 rounded-full bg-white/[0.07]" />
        {[0.25, 0.5, 0.75].map((f) => (
          <span key={f} aria-hidden="true" className="absolute right-1.5 h-px w-2 bg-white/20" style={{ top: `${f * 100}%` }} />
        ))}
      </div>
      {them ? (
        <>
          {/* The drain: at the month's end what's left runs out of it. */}
          <span aria-hidden="true" className="absolute -right-3 bottom-3 h-2 w-3.5 rounded-r-[3px] border border-l-0 border-white/15 bg-white/[0.06]" />
          {/* It falls only as far as the tank's foot, clear of the caption below, and pools there. */}
          <span aria-hidden="true" style={anim("welcome-spill", reduced, { opacity: 1 })}>
            <span className="absolute -right-[12px] bottom-0 h-[13px] w-1.5 rounded-b-full bg-[linear-gradient(180deg,rgba(248,113,113,0.95),rgba(248,113,113,0.5))]" />
            <span className="absolute -bottom-1 -right-7 h-2 w-9 rounded-full bg-danger/45 blur-[3px]" />
          </span>
        </>
      ) : null}
    </div>
  );
}

/** A line under a tank that comes and goes with the loop. */
function Tag({ children, name, reduced, still, tone }: { children: ReactNode; name: string; reduced: boolean; still: number; tone: Side }) {
  return (
    <span
      className={cn(
        "absolute left-1/2 top-0 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11.5px] leading-[18px]",
        tone === "them" ? "border-danger/30 bg-[#1a0d0d] text-[#fca5a5]" : "border-accent/35 bg-[#07170d] text-accent",
      )}
      style={anim(name, reduced, { opacity: still })}
    >
      {children}
    </span>
  );
}

function Column({ side, n, reduced }: { side: Side; reduced: boolean } & VariantProps) {
  const them = side === "them";
  return (
    <div className="flex min-w-0 flex-col items-center px-2 pb-4 pt-3 sm:px-4">
      <div className={cn("self-start font-mono text-[11px] uppercase tracking-[0.14em]", them ? "text-[#fca5a5]" : "text-accent")}>
        {them ? (n ? `Higgsfield ${n.plan.plan}` : "Higgsfield") : "higgsfree"}
      </div>
      <div className="mb-3 mt-1 self-start text-[12px] leading-4 text-fg-subtle">
        {them ? (n ? `${n.plan.credits.toLocaleString("en-US")} credits for $${n.plan.monthly} a month` : "Credits each month") : "Your balance at the provider"}
      </div>

      <Tank side={side} reduced={reduced} />

      <div className="mt-3 text-[12px] text-fg-muted">{them ? "Spent as you make clips" : n ? `−${usd(n.clipOpenRouter)} a clip` : "Paid per clip"}</div>

      {/* Two moments of the loop share one slot, so nothing below moves. */}
      <div className="relative mt-2 h-6 w-full">
        {them ? (
          <>
            <Tag name="welcome-spill" reduced={reduced} still={1} tone="them">
              Unused credits expire
            </Tag>
            <Tag name="welcome-tag-refill" reduced={reduced} still={0} tone="them">
              {n ? `New month: −$${n.plan.monthly}` : "New month, new charge"}
            </Tag>
          </>
        ) : (
          <>
            <Tag name="welcome-keep" reduced={reduced} still={1} tone="us">
              No monthly reset
            </Tag>
            <Tag name="welcome-tag-topup" reduced={reduced} still={0} tone="us">
              Top up any amount
            </Tag>
          </>
        )}
      </div>
    </div>
  );
}

/** I: the same month, as two tanks. At its end Higgsfield's remainder drains away; the provider balance stays. */
export function TanksVariant({ n }: VariantProps) {
  const reduced = useReducedMotion();
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>What happens, at the end of the month, to what you didn&apos;t use.</DialogDescription>

      <div className={cn("mt-5 overflow-hidden rounded-card border border-white/[0.07] bg-[#0b0b0d]", DOT_GRID)}>
        <div className="grid grid-cols-2 divide-x divide-white/[0.06]">
          <Column side="them" n={n} reduced={reduced} />
          <Column side="us" n={n} reduced={reduced} />
        </div>

        {/* The month both tanks live through. */}
        <div className="border-t border-white/[0.06] px-4 pb-3 pt-2.5 sm:px-5">
          <div className="relative flex text-[11px] text-fg-subtle">
            <span style={{ width: `${MONTH_END}%` }}>Month 1</span>
            <span className="pl-2">Month 2</span>
          </div>
          <div className="relative mt-1.5 h-1 rounded-full bg-white/[0.07]">
            <span className="absolute -top-1 h-3 w-px bg-white/40" style={{ left: `${MONTH_END}%` }} />
            <span
              aria-hidden="true"
              className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.7)]"
              style={anim("welcome-playhead", reduced, { left: `${MONTH_END + 6}%` })}
            />
          </div>
        </div>
      </div>

      <DarkPatternsRow />
    </>
  );
}
