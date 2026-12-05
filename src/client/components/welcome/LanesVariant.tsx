import { useId } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { Badge, Chip, DARK_PATTERNS, Orb, useReducedMotion, useWide } from "./parts";

/** The floor, in viewBox units: everything runs to one vanishing point, where the model sits. A phone gets a taller, narrower one. */
interface Floor {
  w: number;
  h: number;
  vp: { x: number; y: number };
  /** Bottom edges of the two lanes. */
  them: readonly [number, number];
  us: readonly [number, number];
}
const WIDE: Floor = { w: 680, h: 340, vp: { x: 340, y: 70 }, them: [70, 250], us: [430, 610] };
const NARROW: Floor = { w: 400, h: 380, vp: { x: 200, y: 74 }, them: [6, 176], us: [224, 394] };

/** Where Higgsfield's lane meets its three gates (plan, credits, expiry), as a share of the way from you to the model. */
const GATES = [0.22, 0.55, 0.78] as const;
/** How much light gets past each gate, from you to the model. */
const LIGHT = [1, 0.5, 0.22, 0.07] as const;

/** D: your money as light on a floor (after interior.dev's hero): Higgsfield's lane loses it at three gates, higgsfree's runs straight to the model. */
export function LanesVariant({ n }: VariantProps) {
  const id = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const f = useWide() ? WIDE : NARROW;
  const { w: W, h: H, vp: VP } = f;

  const yAt = (share: number) => H - (H - VP.y) * share;
  const xAt = (xb: number, y: number) => VP.x + (xb - VP.x) * ((y - VP.y) / (H - VP.y));
  const lane = ([a, b]: readonly [number, number]) => `${a},${H} ${b},${H} ${VP.x},${VP.y}`;
  const pct = (x: number, y: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` });
  const gates = GATES.map(yAt);

  const pulse = (gid: string, color: string, dur: string) => (
    <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="0" y1={H} x2="0" y2={H - 110}>
      <stop offset="0" stopColor={color} stopOpacity="0" />
      <stop offset="0.5" stopColor={color} stopOpacity="0.95" />
      <stop offset="1" stopColor={color} stopOpacity="0" />
      {reduced ? null : <animateTransform attributeName="gradientTransform" type="translate" from="0 110" to={`0 ${-(H - VP.y)}`} dur={dur} repeatCount="indefinite" />}
    </linearGradient>
  );

  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>Two roads to the same AI models. One has gates on it.</DialogDescription>

      <div className="relative mt-5 overflow-hidden rounded-card border border-white/[0.07] bg-[#08080a]">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.35" stopColor="#fff" stopOpacity="0.5" />
              <stop offset="1" stopColor="#fff" stopOpacity="1" />
            </linearGradient>
            <mask id={`${id}-floor`}>
              <rect width={W} height={H} fill={`url(#${id}-fade)`} />
            </mask>
            {/* What's left of the light after each gate. */}
            <linearGradient id={`${id}-loss`} gradientUnits="userSpaceOnUse" x1="0" y1={H} x2="0" y2={VP.y}>
              {GATES.flatMap((share, i) => [
                <stop key={`a${i}`} offset={share} stopColor="#fff" stopOpacity={LIGHT[i]} />,
                <stop key={`b${i}`} offset={share} stopColor="#fff" stopOpacity={LIGHT[i + 1]} />,
              ])}
              <stop offset="1" stopColor="#fff" stopOpacity={LIGHT[3]} />
            </linearGradient>
            <mask id={`${id}-them`}>
              <polygon points={lane(f.them)} fill={`url(#${id}-loss)`} />
            </mask>
            {pulse(`${id}-p-them`, "#fca5a5", "2.4s")}
            {pulse(`${id}-p-us`, "#5dfd8c", "1.6s")}
            <linearGradient id={`${id}-us-fill`} x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="#5dfd8c" stopOpacity="0.18" />
              <stop offset="1" stopColor="#5dfd8c" stopOpacity="0.05" />
            </linearGradient>
            <filter id={`${id}-glow`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
          </defs>

          {/* The floor: slats running to the vanishing point, and depth lines closer together towards it. */}
          <g mask={`url(#${id}-floor)`} stroke="#fff" strokeOpacity="0.09" strokeWidth="1">
            {Array.from({ length: 29 }, (_, i) => VP.x - 14 * 75 + i * 75).map((xb) => (
              <line key={xb} x1={xb} y1={H} x2={VP.x} y2={VP.y} />
            ))}
            {Array.from({ length: 9 }, (_, i) => VP.y + (H - VP.y) * ((i + 1) / 9) ** 1.8).map((y) => (
              <line key={y} x1="0" y1={y} x2={W} y2={y} strokeOpacity="0.05" />
            ))}
          </g>

          {/* Higgsfield's lane: dim, and the light drops at each gate. */}
          <polygon points={lane(f.them)} fill="#f87171" fillOpacity="0.05" stroke="#f87171" strokeOpacity="0.25" />
          <g mask={`url(#${id}-them)`}>
            <polygon points={lane(f.them)} fill={`url(#${id}-p-them)`} />
          </g>
          {gates.map((y) => {
            const a = xAt(f.them[0], y) - 6;
            const b = xAt(f.them[1], y) + 6;
            return (
              <g key={y}>
                <rect x={a} y={y - 7} width={b - a} height="14" rx="7" fill="#f87171" fillOpacity="0.14" />
                <rect x={a} y={y - 2.5} width={b - a} height="5" rx="2.5" fill="#f87171" fillOpacity="0.9" />
              </g>
            );
          })}

          {/* higgsfree's lane: clear, glowing, and every pulse reaches the model. */}
          <polygon points={lane(f.us)} fill="none" stroke="#5dfd8c" strokeOpacity="0.5" strokeWidth="6" filter={`url(#${id}-glow)`} />
          <polygon points={lane(f.us)} fill={`url(#${id}-us-fill)`} stroke="#5dfd8c" strokeOpacity="0.5" />
          <polygon points={lane(f.us)} fill={`url(#${id}-p-us)`} />
        </svg>

        {/* The model, at the vanishing point, named above it. */}
        <div className="absolute -translate-x-1/2 -translate-y-1/2" style={pct(VP.x, VP.y)}>
          <Orb size={44} />
        </div>
        <div className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-fg-muted" style={{ ...pct(VP.x, VP.y), marginTop: -46 }}>
          AI model
        </div>

        {gates.map((y, i) => (
          <span key={y} className="absolute -translate-x-1/2 -translate-y-1/2" style={pct(xAt(f.them[0], y) - 18, y)}>
            <Badge n={i + 1} />
          </span>
        ))}

        <span
          className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-accent/35 bg-[#08080a]/90 px-2.5 py-1 text-[11.5px] font-medium text-accent tabular-nums"
          style={pct(xAt((f.us[0] + f.us[1]) / 2, yAt(0.4)), yAt(0.4))}
        >
          {n ? `${usd(n.clipOpenRouter)} a clip` : "per clip"}
        </span>

        {(["them", "us"] as const).map((s) => {
          const [a, b] = f[s];
          return (
            <span
              key={s}
              className={`absolute bottom-2.5 -translate-x-1/2 whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.14em] sm:text-[11px] ${s === "them" ? "text-[#fca5a5]" : "text-accent"}`}
              style={{ left: `${((a + b) / 2 / W) * 100}%` }}
            >
              {s === "them" ? "Higgsfield" : "higgsfree"}
            </span>
          );
        })}
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-2">
        <div className="flex flex-col gap-1.5">
          <span className="text-label text-danger">Dark patterns</span>
          {DARK_PATTERNS.map((d, i) => (
            <Chip key={d} tone="them" n={i + 1} className="self-start">
              {d}
            </Chip>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-label text-accent">higgsfree</span>
          <Chip tone="us" className="self-start">
            Your key, straight to the provider
          </Chip>
          <Chip tone="us" className="self-start">
            {n ? `Seedance 2.5 at ${usd(n.clipOpenRouter)} a clip, the list price` : "The provider's list price, per clip"}
          </Chip>
          <Chip tone="us" className="self-start">
            higgsfree adds nothing on top
          </Chip>
        </div>
      </div>
    </>
  );
}
