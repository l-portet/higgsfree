import { useCallback, useRef, useState, type AnimationEvent, type CSSProperties, type ReactNode } from "react";
import { Check, Coins, KeyRound, RotateCcw, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { Badge, Chip, DARK_PATTERNS, DOT_GRID, OUR_WAY, Orb, Segmented, useAutoFlip, useReducedMotion, type Side } from "./parts";

/** The band, after glimm's "prism" palette but led by the site's mint: soft at the edges, white at the core. */
const BAND =
  "linear-gradient(90deg, transparent 0%, rgba(93,253,140,0.05) 10%, rgba(93,253,140,0.45) 30%, rgba(103,232,249,0.8) 44%, rgba(255,255,255,0.95) 50%, rgba(129,140,248,0.75) 57%, rgba(232,121,249,0.35) 74%, transparent 92%)";
const RIPPLE = "repeating-linear-gradient(180deg, rgba(255,255,255,0.22) 0 1px, transparent 1px 5px)";

function Node({ icon, label, sub, badge, tone }: { icon: ReactNode; label: string; sub: string; badge?: number; tone: Side }) {
  return (
    <div className="flex w-[112px] shrink-0 flex-col items-center text-center">
      <div className="relative">
        {icon}
        {badge ? <Badge n={badge} className="absolute -right-1.5 -top-1.5" /> : null}
      </div>
      <div className={cn("mt-2 text-[13px] font-medium", tone === "us" ? "text-fg" : "text-fg")}>{label}</div>
      <div className="text-caption">{sub}</div>
    </div>
  );
}

function Tile({ children, tone }: { children: ReactNode; tone: "them" | "us" | "neutral" }) {
  return (
    <span
      className={cn(
        "grid size-14 place-items-center rounded-[16px] border shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]",
        tone === "them" && "border-danger/30 bg-danger/[0.07] text-[#fca5a5]",
        tone === "us" && "border-accent/35 bg-accent/[0.08] text-accent shadow-[0_0_24px_-6px_rgba(93,253,140,0.5),inset_0_1px_0_rgba(255,255,255,0.06)]",
        tone === "neutral" && "border-white/10 bg-white/[0.04] text-fg-muted",
      )}
    >
      {children}
    </span>
  );
}

/** A leg of the path: vertical on a phone, horizontal from `sm`. Its label sits on the line. */
function Wire({ label, badge, tone }: { label: ReactNode; badge?: number; tone: Side }) {
  return (
    <div className="relative flex min-h-[68px] w-full flex-1 items-center justify-center sm:h-14 sm:min-h-0 sm:w-auto">
      <span
        aria-hidden="true"
        className={cn(
          "absolute left-1/2 top-0 h-full w-px -translate-x-1/2 sm:left-0 sm:top-1/2 sm:h-px sm:w-full sm:-translate-y-1/2 sm:translate-x-0",
          tone === "them" ? "bg-[repeating-linear-gradient(180deg,rgba(255,255,255,0.22)_0_4px,transparent_4px_8px)] sm:bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.22)_0_4px,transparent_4px_8px)]" : "bg-accent/30",
        )}
      />
      {tone === "us" ? (
        <>
          <span aria-hidden="true" className="absolute left-1/2 top-0 h-full w-[3px] -translate-x-1/2 animate-[welcome-flow-y_1.8s_linear_infinite] bg-[linear-gradient(180deg,transparent,#5dfd8c,transparent)] bg-[length:100%_40%] bg-no-repeat blur-[1px] sm:hidden" />
          <span aria-hidden="true" className="absolute left-0 top-1/2 hidden h-[3px] w-full -translate-y-1/2 animate-[welcome-flow-x_1.8s_linear_infinite] bg-[linear-gradient(90deg,transparent,#5dfd8c,transparent)] bg-[length:40%_100%] bg-no-repeat blur-[1px] sm:block" />
        </>
      ) : null}
      <span
        className={cn(
          "relative z-10 flex items-center gap-1.5 whitespace-nowrap rounded-full border bg-[#0b0b0d] px-2.5 py-1 text-[12px] font-medium tabular-nums",
          tone === "them" ? "border-white/10 text-fg-muted" : "border-accent/35 text-accent",
        )}
      >
        {badge ? <Badge n={badge} /> : null}
        {label}
      </span>
    </div>
  );
}

function View({ side, n }: { side: Side } & VariantProps) {
  const plans = n?.plans;
  const prices = plans?.map((p) => p.monthly) ?? [];
  const range = prices.length ? `$${Math.min(...prices)}–${Math.max(...prices)}/mo` : "a monthly plan";
  return (
    <div className="flex flex-col">
      <div className={cn("px-4 pt-4 font-mono text-[11px] uppercase tracking-[0.14em] sm:px-5", side === "them" ? "text-[#fca5a5]" : "text-accent")}>
        {side === "them" ? "Higgsfield" : "higgsfree"}
      </div>
      <div className="flex flex-col items-center px-4 py-5 sm:flex-row sm:items-start sm:px-6 sm:pb-8 sm:pt-9">
        {side === "them" ? (
          <>
            <Node tone="them" label="You" sub="pick a plan" icon={<Tile tone="neutral"><User size={22} strokeWidth={1.75} /></Tile>} />
            <Wire tone="them" label={range} badge={1} />
            <Node tone="them" label="Higgsfield" sub="turns it into credits" badge={2} icon={<Tile tone="them"><Coins size={22} strokeWidth={1.75} /></Tile>} />
            <Wire tone="them" label="credits" badge={3} />
            <Node tone="them" label="AI model" sub="Veo, Kling, Seedance…" icon={<Orb dim />} />
          </>
        ) : (
          <>
            <Node tone="us" label="You" sub="your own key" icon={<Tile tone="us"><KeyRound size={22} strokeWidth={1.75} /></Tile>} />
            <Wire tone="us" label={n ? `${usd(n.clipOpenRouter)} a clip, the provider's price` : "per clip, at the provider's price"} />
            <Node tone="us" label="AI model" sub="via OpenRouter, fal…" icon={<Orb />} />
          </>
        )}
      </div>
      <div className="flex flex-col gap-1.5 border-t border-white/[0.06] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2 sm:px-5">
        <span className={cn("text-label", side === "them" ? "text-danger" : "text-accent")}>{side === "them" ? "Dark patterns" : "Instead"}</span>
        {side === "them"
          ? DARK_PATTERNS.map((d, i) => (
              <Chip key={d} tone="them" n={i + 1} className="self-start">
                {d}
              </Chip>
            ))
          : OUR_WAY.map((d) => (
              <Chip key={d} tone="us" className="self-start">
                <Check size={11} strokeWidth={3} aria-hidden="true" />
                {d}
              </Chip>
            ))}
      </div>
    </div>
  );
}

/** A: Higgsfield's system first, then a light band sweeps across (after glimm.dev) and leaves higgsfree's behind it. */
export function SweepVariant({ n }: VariantProps) {
  const reduced = useReducedMotion();
  const [side, setSide] = useState<Side>("them");
  const [sweep, setSweep] = useState<{ from: Side; key: number } | null>(null);
  const sideRef = useRef<Side>("them");

  const go = useCallback(
    (next: Side) => {
      const from = sideRef.current;
      if (from === next) return;
      sideRef.current = next;
      setSide(next);
      setSweep(reduced ? null : { from, key: Date.now() });
    },
    [reduced],
  );
  const touch = useAutoFlip(side, go, 2600, !reduced);

  const done = (e: AnimationEvent) => {
    if (e.target === e.currentTarget) setSweep(null);
  };

  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>The same AI models. Higgsfield puts a plan between you and them; higgsfree doesn&apos;t.</DialogDescription>

      <div className={cn("relative mt-5 overflow-hidden rounded-card border border-white/[0.07] bg-[#0b0b0d]", DOT_GRID)}>
        <div className="absolute right-3 top-3 z-30 flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Replay"
            onClick={() => {
              touch();
              go(side === "us" ? "them" : "us");
            }}
            className="hidden size-7 place-items-center rounded-full sm:grid border border-white/[0.08] bg-black/40 text-fg-subtle transition-colors hover:text-fg"
          >
            <RotateCcw size={13} />
          </button>
          <Segmented
            value={side}
            onChange={(s) => {
              touch();
              go(s);
            }}
          />
        </div>

        {/* Both views share one cell, the hidden one keeping its height, so the dialog never jumps. */}
        <div className="grid [&>*]:[grid-area:1/1]">
          {(["them", "us"] as const).map((s) => (
            <div key={s} className={cn(s !== side && "invisible")}>
              <View side={s} n={n} />
            </div>
          ))}
          {sweep ? (
            <div
              key={sweep.key}
              aria-hidden="true"
              className="pointer-events-none relative z-20 animate-[welcome-sweep_1100ms_cubic-bezier(0.45,0.05,0.25,1)_forwards]"
              onAnimationEnd={done}
            >
              <div className={cn("h-full bg-[#0b0b0d]", DOT_GRID)} style={{ clipPath: "inset(0 0 0 clamp(0%, var(--sweep), 100%))" } as CSSProperties}>
                <View side={sweep.from} n={n} />
              </div>
              <span className="absolute -inset-y-4 w-[44%] mix-blend-screen blur-[10px]" style={{ left: "calc(var(--sweep) - 22%)", background: BAND }} />
              <span
                className="absolute inset-y-0 w-[30%] opacity-60 mix-blend-screen"
                style={{ left: "calc(var(--sweep) - 15%)", background: RIPPLE, maskImage: "linear-gradient(90deg, transparent, #000 45% 55%, transparent)" }}
              />
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
