import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { DarkPatternsRow, useReducedMotion, useWide } from "./parts";

const MINT = "#5dfd8c";
const RED = "#f87171";
const HATCH = "repeating-linear-gradient(135deg, rgba(248,113,113,0.35) 0 1.5px, transparent 1.5px 5px)";

/**
 * G: a month's bill against the clips made in it. higgsfree's line is the provider's price times the clips; Higgsfield's
 * is the plan's fee, which it costs at least. Where the two cross, the comparison stops being knowable: past it,
 * Higgsfield's bill depends on how many credits a clip takes, which it doesn't publish. So the line goes dashed and
 * the area above it is hatched rather than drawn.
 */
export function ChartVariant({ n }: VariantProps) {
  const wide = useWide();
  const reduced = useReducedMotion();
  const hatch = useId().replace(/:/g, "");
  const [k, setK] = useState(10);

  if (!n) {
    return (
      <>
        <DialogTitle>How higgsfree works</DialogTitle>
        <DialogDescription>On higgsfree you pay for the clips you make, at the provider&apos;s price. No plan, no credits.</DialogDescription>
        <DarkPatternsRow />
      </>
    );
  }

  const p = n.clipOpenRouter;
  const fee = n.plan.monthly;
  const cross = fee / p;
  /** The most clips that cost less than the plan's fee: 50 at $1.16 against $59 (50 × 1.16 = 58; 51 × 1.16 = 59.16). */
  const under = Math.ceil(cross) - 1;
  const xMax = Math.ceil((cross * 1.7) / 10) * 10;
  const yMax = Math.ceil((p * xMax) / 30) * 30;
  const xStep = xMax > 60 ? 20 : 10;

  const W = wide ? 600 : 320;
  const H = wide ? 220 : 196;
  const m = { l: 36, r: 10, t: 10, b: 22 };
  const x = (v: number) => m.l + (v / xMax) * (W - m.l - m.r);
  const y = (v: number) => H - m.b - (v / yMax) * (H - m.t - m.b);
  const yTicks = [0, yMax / 3, (2 * yMax) / 3, yMax];
  const xTicks = Array.from({ length: Math.floor(xMax / xStep) + 1 }, (_, i) => i * xStep);
  const draw = reduced ? undefined : "animate-[welcome-draw_900ms_cubic-bezier(0.3,0.7,0.2,1)_both]";
  const late = reduced ? undefined : "animate-[welcome-rise_500ms_ease-out_800ms_both]";

  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>A month of Seedance 2.5 clips: a flat plan on Higgsfield, only the clips you make on higgsfree.</DialogDescription>

      <div className="mt-5 rounded-card border border-white/[0.07] bg-[#0b0b0d] px-3 pb-4 pt-3 sm:px-5">
        {/* Legend, in words a first-time visitor can check against the lines. */}
        <div className="flex flex-col gap-1 text-[12px] sm:flex-row sm:flex-wrap sm:gap-x-5">
          <span className="flex flex-wrap items-center gap-x-2 text-fg">
            <span className="h-[3px] w-4 rounded-full" style={{ background: MINT }} />
            higgsfree: {usd(p)} a clip
            <span className="basis-full pl-6 text-fg-subtle sm:basis-auto sm:pl-0">on OpenRouter, 5 s at 720p</span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 text-fg">
            <span className="h-[3px] w-4 rounded-full" style={{ background: RED }} />
            Higgsfield {n.plan.plan}: ${fee} a month or more
            <span className="basis-full pl-6 text-fg-subtle sm:basis-auto sm:pl-0">billed monthly</span>
          </span>
        </div>

        <svg width="100%" viewBox={`0 0 ${W} ${H}`} className="mt-3 block" role="img" aria-label={`Up to ${under} clips a month, higgsfree costs less than Higgsfield's ${n.plan.plan} plan.`}>
          <defs>
            <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="5" stroke="rgba(248,113,113,0.22)" strokeWidth="1.25" />
            </pattern>
          </defs>

          {yTicks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.06)" />
              <text x={m.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)" className="tabular-nums">
                ${t}
              </text>
            </g>
          ))}
          {xTicks.map((t, i) => (
            <text key={t} x={x(t)} y={H - 6} textAnchor={i === 0 ? "start" : "middle"} fontSize="10" fill="rgba(255,255,255,0.4)" className="tabular-nums">
              {i === xTicks.length - 1 ? `${t} clips` : t}
            </text>
          ))}

          {/* Where higgsfree costs less: between its line and the plan's fee. */}
          <polygon points={`${x(0)},${y(0)} ${x(cross)},${y(fee)} ${x(0)},${y(fee)}`} fill="rgba(93,253,140,0.08)" className={late} />
          <g className={late} fontSize="10.5">
            <text x={x(0) + 8} y={y(fee) + 16} fill={MINT}>
              higgsfree costs less
            </text>
            <text x={x(0) + 8} y={y(fee) + 30} fill="rgba(93,253,140,0.7)">
              up to {under} clips
            </text>
          </g>

          {/* Past the crossing nobody outside Higgsfield can draw its bill. */}
          <rect x={x(cross)} y={y(yMax)} width={x(xMax) - x(cross)} height={y(fee) - y(yMax)} fill={`url(#${hatch})`} className={late} />
          <text x={x(xMax) - 6} y={y(yMax) + 16} textAnchor="end" fontSize="16" fontWeight="600" fill="rgba(252,165,165,0.8)" className={late}>
            ?
          </text>

          <line x1={x(0)} x2={x(cross)} y1={y(fee)} y2={y(fee)} stroke={RED} strokeWidth="2.5" strokeLinecap="round" pathLength={1} strokeDasharray={reduced ? undefined : 1} className={draw} />
          <line x1={x(cross)} x2={x(xMax)} y1={y(fee)} y2={y(fee)} stroke={RED} strokeOpacity="0.6" strokeWidth="2" strokeDasharray="4 5" className={late} />
          <line x1={x(0)} x2={x(xMax)} y1={y(0)} y2={y(p * xMax)} stroke={MINT} strokeWidth="2.5" strokeLinecap="round" pathLength={1} strokeDasharray={reduced ? undefined : 1} className={cn(draw, "[filter:drop-shadow(0_0_6px_rgba(93,253,140,0.5))]")} />
          <circle cx={x(cross)} cy={y(fee)} r="4" fill="#0b0b0d" stroke="#fff" strokeWidth="1.5" className={late} />

          {/* The scrubber: the slider below moves it. */}
          <line x1={x(k)} x2={x(k)} y1={y(0)} y2={y(yMax)} stroke="rgba(255,255,255,0.22)" strokeDasharray="2 3" />
          <circle cx={x(k)} cy={y(p * k)} r="4.5" fill={MINT} />
          <circle cx={x(k)} cy={y(fee)} r="4.5" fill={RED} />
        </svg>

        <div className="mt-1 flex items-center gap-2 text-[11.5px] text-fg-subtle">
          <span className="h-3 w-4 shrink-0 rounded-[3px] border border-danger/30" style={{ background: HATCH }} />
          Past {under} clips, it depends on how many {n.plan.credits.toLocaleString("en-US")} credits make. Higgsfield doesn&apos;t say.
        </div>

        {/* Try a month. */}
        <div className="mt-4 grid grid-cols-2 items-end gap-x-4 gap-y-2 border-t border-white/[0.06] pt-3 sm:grid-cols-[1fr_auto_auto]">
          <label className="col-span-2 flex flex-col gap-1 sm:col-span-1">
            <span className="text-[12px] text-fg-muted">
              Clips this month: <span className="font-semibold text-fg tabular-nums">{k}</span>
            </span>
            <input type="range" min={0} max={xMax} value={k} onChange={(e) => setK(Number(e.target.value))} className="w-full accent-accent" />
          </label>
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">higgsfree</div>
            <div className="text-[22px] font-semibold leading-7 text-fg tabular-nums">{usd(p * k)}</div>
          </div>
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#fca5a5]">Higgsfield</div>
            <div className="flex items-baseline gap-1 text-[22px] font-semibold leading-7 text-fg tabular-nums">
              ${fee}
              <span className="text-[12px] font-normal leading-none text-fg-subtle">or more</span>
            </div>
          </div>
        </div>
      </div>

      <DarkPatternsRow />
    </>
  );
}
