import type { ReactNode } from "react";
import { Coins, Hourglass, KeyRound } from "lucide-react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { Badge, DOT_GRID, DarkPatternsRow, Orb, useReducedMotion, useWide, type Side } from "./parts";

/** A ribbon from [x0, x1] at the top to [x2, x3] at the bottom, `h` tall: the Sankey link. */
const ribbon = (x0: number, x1: number, x2: number, x3: number, h: number) =>
  `M${x0} 0 C${x0} ${h / 2} ${x2} ${h / 2} ${x2} ${h} L${x3} ${h} C${x3} ${h / 2} ${x1} ${h / 2} ${x1} 0 Z`;

const FORK_H = 64;

/**
 * Where the money splits. Higgsfield's two links are hatched and dashed, with a "?" on the fork: nobody outside it
 * knows how much of a plan reaches the model and how much expires. higgsfree's is drawn to scale: all of it goes
 * on, and the link to higgsfree is a hairline.
 */
function Fork({ side, w, bw, reduced }: { side: Side; w: number; bw: number; reduced: boolean }) {
  const c = w / 2;
  const [l, r] = [w / 4, (3 * w) / 4];
  const id = `welcome-hatch-${side}`;
  return (
    <div className="relative" style={{ width: w, height: FORK_H }}>
      <svg width={w} height={FORK_H} viewBox={`0 0 ${w} ${FORK_H}`} aria-hidden="true" className="block overflow-visible">
        <defs>
          <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="6" height="6" fill="rgba(255,255,255,0.03)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(252,165,165,0.35)" strokeWidth="1.5" />
          </pattern>
        </defs>
        {side === "them" ? (
          <>
            <path d={ribbon(c - bw / 2, c, l - bw / 4, l + bw / 4, FORK_H)} fill={`url(#${id})`} stroke="rgba(252,165,165,0.45)" strokeDasharray="3 3" />
            <path d={ribbon(c, c + bw / 2, r - bw / 4, r + bw / 4, FORK_H)} fill={`url(#${id})`} stroke="rgba(252,165,165,0.45)" strokeDasharray="3 3" />
          </>
        ) : (
          <>
            <path d={ribbon(c - bw / 2, c + bw / 2, l - bw / 2, l + bw / 2, FORK_H)} fill="rgba(93,253,140,0.22)" stroke="rgba(93,253,140,0.5)" />
            <path d={`M${c + bw / 2 - 1} 0 C${c + bw / 2 - 1} ${FORK_H / 2} ${r} ${FORK_H / 2} ${r} ${FORK_H}`} fill="none" stroke="rgba(93,253,140,0.7)" strokeWidth="1.25" />
            {reduced ? null : (
              <path
                d={`M${c} 0 C${c} ${FORK_H / 2} ${l} ${FORK_H / 2} ${l} ${FORK_H}`}
                fill="none"
                stroke="#eafff1"
                strokeWidth={bw * 0.5}
                strokeLinecap="round"
                strokeDasharray="14 106"
                opacity="0.35"
                className="animate-[welcome-dash_1.8s_linear_infinite] [filter:blur(4px)]"
              />
            )}
          </>
        )}
      </svg>
      {side === "them" ? (
        <span className="absolute left-1/2 top-[18px] grid size-6 -translate-x-1/2 place-items-center rounded-full border border-danger/40 bg-[#1a0d0d] text-[13px] font-semibold text-[#fca5a5]">?</span>
      ) : null}
    </div>
  );
}

/** The straight link from what you pay to who takes it. */
function Link({ side, bw, reduced }: { side: Side; bw: number; reduced: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn("relative h-7 overflow-hidden border-x", side === "them" ? "border-white/15 bg-white/[0.07]" : "border-accent/50 bg-accent/[0.22]")}
      style={{ width: bw }}
    >
      {side === "us" && !reduced ? (
        <span className="absolute inset-0 animate-[welcome-flow-y_1.8s_linear_infinite] bg-[linear-gradient(180deg,transparent,rgba(234,255,241,0.55),transparent)] bg-[length:100%_60%] bg-no-repeat blur-[2px]" />
      ) : null}
    </div>
  );
}

function Tile({ children, tone }: { children: ReactNode; tone: Side | "neutral" }) {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-[11px] border",
        tone === "them" && "border-danger/30 bg-danger/[0.08] text-[#fca5a5]",
        tone === "us" && "border-accent/35 bg-accent/[0.1] text-accent",
        tone === "neutral" && "border-white/10 bg-white/[0.04] text-fg-muted",
      )}
    >
      {children}
    </span>
  );
}

function End({ icon, label, sub, badge }: { icon: ReactNode; label: string; sub: ReactNode; badge?: number }) {
  return (
    <div className="flex flex-col items-center px-0.5 text-center">
      <div className="relative">
        {icon}
        {badge ? <Badge n={badge} className="absolute -right-2 -top-1.5" /> : null}
      </div>
      <div className="mt-1.5 text-[12px] font-medium leading-4 text-fg">{label}</div>
      <div className="text-[11px] leading-[14px] text-fg-subtle">{sub}</div>
    </div>
  );
}

function Column({ side, n, w, bw, reduced }: { side: Side; w: number; bw: number; reduced: boolean } & VariantProps) {
  const them = side === "them";
  return (
    <div className="flex min-w-0 flex-col items-center px-2 pb-5 pt-3 sm:px-4">
      <div className={cn("self-start font-mono text-[11px] uppercase tracking-[0.14em]", them ? "text-[#fca5a5]" : "text-accent")}>
        {them ? "Higgsfield" : "higgsfree"}
      </div>

      {/* What you pay. */}
      <div className="mt-4 flex flex-col items-center">
        <div className="relative">
          <span className={cn("text-[26px] font-semibold leading-8 tracking-[-0.02em] tabular-nums", them ? "text-fg" : "text-accent")}>
            {them ? (n ? `$${n.plan.monthly}` : "A plan") : n ? usd(n.clipOpenRouter) : "A clip"}
          </span>
          {them ? <Badge n={1} className="absolute -right-5 top-0.5" /> : null}
        </div>
        <div className="text-[11.5px] text-fg-subtle">{them ? (n ? `a month, ${n.plan.plan} plan` : "a month") : "one Seedance 2.5 clip"}</div>
      </div>
      <div className="mt-2" />
      <Link side={side} bw={bw} reduced={reduced} />

      {/* Who takes it. */}
      <div className={cn("flex items-center gap-2 rounded-full border bg-[#0b0b0d] py-1 pl-1 pr-3", them ? "border-danger/25" : "border-accent/35")}>
        <Tile tone={side}>{them ? <Coins size={17} strokeWidth={1.75} /> : <KeyRound size={17} strokeWidth={1.75} />}</Tile>
        <div className="relative leading-4">
          <div className="text-[12.5px] font-medium text-fg">{them ? "Higgsfield" : "OpenRouter"}</div>
          <div className="text-[11px] text-fg-subtle">{them ? (n ? `${n.plan.credits.toLocaleString("en-US")} credits` : "credits") : "your own key"}</div>
          {them ? <Badge n={2} className="absolute -right-6 top-0" /> : null}
        </div>
      </div>

      <Fork side={side} w={w} bw={bw} reduced={reduced} />

      {/* Where it ends. */}
      <div className="grid grid-cols-2" style={{ width: Math.max(w, 140) }}>
        {them ? (
          <>
            <End icon={<Orb size={36} dim />} label="AI model" sub="? credits a clip" />
            <End icon={<Tile tone="them"><Hourglass size={16} strokeWidth={1.75} /></Tile>} label="Expired" sub="what's unused" badge={3} />
          </>
        ) : (
          <>
            <End icon={<Orb size={36} />} label="AI model" sub="at its list price" />
            <End icon={<Tile tone="neutral"><span className="size-1.5 rounded-full bg-accent/70" /></Tile>} label="higgsfree" sub="keeps $0.00" />
          </>
        )}
      </div>
    </div>
  );
}

/** F: follow the money, as two small Sankeys. Higgsfield's splits where nobody can measure it; higgsfree's goes straight on. */
export function FlowVariant({ n }: VariantProps) {
  const wide = useWide();
  const reduced = useReducedMotion();
  const w = wide ? 200 : 136;
  const bw = wide ? 60 : 44;
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>Follow the money. On higgsfree all of it reaches the provider, and higgsfree keeps none of it.</DialogDescription>

      <div className={cn("mt-5 grid grid-cols-2 divide-x divide-white/[0.06] overflow-hidden rounded-card border border-white/[0.07] bg-[#0b0b0d]", DOT_GRID)}>
        <Column side="them" n={n} w={w} bw={bw} reduced={reduced} />
        <Column side="us" n={n} w={w} bw={bw} reduced={reduced} />
      </div>

      <DarkPatternsRow numbered />
    </>
  );
}
