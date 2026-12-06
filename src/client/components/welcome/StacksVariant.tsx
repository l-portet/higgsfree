import { useCallback, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { DOT_GRID, DarkPatternsRow, Segmented, useAutoFlip, useReducedMotion, useWide, type Side } from "./parts";

type PlateId = "you" | "plan" | "credits" | "provider" | "model";
type Tone = "neutral" | "them" | "us" | "model";

/** What stands between you and the model on each side, top to bottom. Money layers only: what you pay, and who to. */
const STACK: Record<Side, PlateId[]> = {
  them: ["you", "plan", "credits", "model"],
  us: ["you", "provider", "model"],
};
/** Drawn bottom first, so each plate sits on the one below it. */
const PAINT: PlateId[] = ["model", "provider", "credits", "plan", "you"];

const FACES: Record<Tone, { top: string; left: string; right: string; edge: string }> = {
  neutral: { top: "#26262b", left: "#1a1a1e", right: "#131316", edge: "rgba(255,255,255,0.12)" },
  them: { top: "#3a1c1e", left: "#2a1315", right: "#1e0d0e", edge: "rgba(248,113,113,0.45)" },
  us: { top: "#11371f", left: "#0b2715", right: "#071b0e", edge: "rgba(93,253,140,0.55)" },
  model: { top: "url(#welcome-iris)", left: "#1b1630", right: "#130f22", edge: "rgba(255,255,255,0.18)" },
};

function plate(id: PlateId, side: Side, n: VariantProps["n"]): { label: string; sub: string; tone: Tone; badges?: number[] } {
  const prices = n?.plans.map((p) => p.monthly) ?? [];
  switch (id) {
    case "you":
      return { label: "You", sub: side === "them" ? "pick a plan" : "your own key", tone: "neutral" };
    case "plan":
      return { label: "Plan", sub: prices.length ? `$${Math.min(...prices)}–${Math.max(...prices)} a month` : "paid monthly", tone: "them", badges: [1] };
    case "credits":
      return { label: "Credits", sub: n ? `${n.plan.credits.toLocaleString("en-US")} a month on ${n.plan.plan}` : "renewed monthly", tone: "them", badges: [2, 3] };
    case "provider":
      return { label: "Provider", sub: "OpenRouter, fal…", tone: "us" };
    case "model":
      return { label: "AI model", sub: "Seedance, Kling, Veo…", tone: "model" };
  }
}

/**
 * H: the layers between you and the model, as an isometric stack. Higgsfield's plan and credits plates carry its dark
 * patterns; on higgsfree they slide out and the provider, paid with your own key, takes their place.
 */
export function StacksVariant({ n }: VariantProps) {
  const wide = useWide();
  const reduced = useReducedMotion();
  const [side, setSide] = useState<Side>("them");
  const go = useCallback((s: Side) => setSide(s), []);
  const touch = useAutoFlip(side, go, 2400, !reduced);

  const g = wide ? { W: 420, hw: 78, hh: 39, t: 12, gap: 50, pad: 16 } : { W: 300, hw: 56, hh: 28, t: 10, gap: 40, pad: 12 };
  const H = g.pad * 2 + 3 * g.gap + 2 * g.hh + g.t;
  const cx = g.pad + g.hw;
  const ground = H - g.pad - g.t - g.hh;
  /** Where a plate's centre sits in a stack; the shorter stack is centred, so you and the model meet in the middle. */
  const at = (s: Side, id: PlateId) => {
    const list = STACK[s];
    const lift = ((STACK.them.length - list.length) * g.gap) / 2;
    return ground - lift - (list.length - 1 - list.indexOf(id)) * g.gap;
  };

  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>The dark patterns live in the layers higgsfree doesn&apos;t have.</DialogDescription>

      <div className={cn("relative mt-5 overflow-hidden rounded-card border border-white/[0.07] bg-[#0b0b0d]", DOT_GRID)}>
        <div className="absolute right-3 top-3 z-10">
          <Segmented
            value={side}
            onChange={(s) => {
              touch();
              setSide(s);
            }}
          />
        </div>
        <div className={cn("px-4 pt-4 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors sm:px-5", side === "them" ? "text-[#fca5a5]" : "text-accent")}>
          {side === "them" ? "Higgsfield" : "higgsfree"}
        </div>

        <svg
          width={g.W}
          height={H}
          viewBox={`0 0 ${g.W} ${H}`}
          className="mx-auto mb-2 mt-2 block max-w-full overflow-visible"
          role="img"
          aria-label={side === "them" ? "Higgsfield: you, a plan, credits, then the AI model." : "higgsfree: you, the provider, then the AI model."}
        >
          <defs>
            <linearGradient id="welcome-iris" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#5dfd8c" stopOpacity="0.55" />
              <stop offset="0.35" stopColor="#67e8f9" stopOpacity="0.5" />
              <stop offset="0.7" stopColor="#818cf8" stopOpacity="0.5" />
              <stop offset="1" stopColor="#e879f9" stopOpacity="0.5" />
            </linearGradient>
          </defs>
          {PAINT.map((id) => {
            const p = plate(id, side, n);
            const f = FACES[p.tone];
            const on = STACK[side].includes(id);
            // A plate leaving goes out the way it came: Higgsfield's to the right, the provider to the left.
            const home = STACK.them.includes(id) ? "them" : "us";
            const y = on ? at(side, id) : at(home, id);
            const dx = on ? 0 : home === "them" ? 48 : -48;
            const style: CSSProperties = {
              transform: `translate(${cx + dx}px, ${y}px)`,
              opacity: on ? 1 : 0,
              transition: reduced ? "none" : "transform 700ms cubic-bezier(0.2,0.8,0.2,1), opacity 450ms ease",
            };
            return (
              <g key={id} style={style}>
                <polygon points={`${-g.hw},0 0,${g.hh} 0,${g.hh + g.t} ${-g.hw},${g.t}`} fill={f.left} stroke={f.edge} strokeWidth="1" strokeLinejoin="round" />
                <polygon points={`0,${g.hh} ${g.hw},0 ${g.hw},${g.t} 0,${g.hh + g.t}`} fill={f.right} stroke={f.edge} strokeWidth="1" strokeLinejoin="round" />
                <polygon points={`0,${-g.hh} ${g.hw},0 0,${g.hh} ${-g.hw},0`} fill={f.top} stroke={f.edge} strokeWidth="1" strokeLinejoin="round" />
                {p.tone === "us" && on ? <polygon points={`0,${-g.hh} ${g.hw},0 0,${g.hh} ${-g.hw},0`} fill="none" stroke="#5dfd8c" strokeOpacity="0.5" className="[filter:blur(3px)]" /> : null}
                {/* On the front right of the plate, the part the plate above leaves showing. */}
                {p.badges?.map((b, i) => (
                  <g key={b} transform={`translate(${g.hw * 0.5 + (i - (p.badges!.length - 1) / 2) * 20}, ${g.hh * 0.15})`}>
                    <circle r="8" fill="#f87171" />
                    <text y="3.5" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1a0606">
                      {b}
                    </text>
                  </g>
                ))}
                <line x1={g.hw + 4} x2={g.hw + 16} y1="0" y2="0" stroke="rgba(255,255,255,0.18)" />
                <text x={g.hw + 22} y="-1" fontSize="12.5" fontWeight="600" fill={p.tone === "them" ? "#fca5a5" : p.tone === "us" ? "#5dfd8c" : "rgba(255,255,255,0.9)"}>
                  {p.label}
                </text>
                <text x={g.hw + 22} y="13" fontSize="11" fill="rgba(255,255,255,0.45)">
                  {p.sub}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <DarkPatternsRow numbered />
    </>
  );
}
