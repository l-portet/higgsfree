import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { HIGGSFIELD_SEEDANCE_PLAN, higgsfieldPlan } from "@/lib/higgsfield";

export type Side = "them" | "us";

const gate = higgsfieldPlan(HIGGSFIELD_SEEDANCE_PLAN);

/** What each side does, in a handful of words. Higgsfield's lines restate lib/higgsfield.ts; none carries a figure it doesn't source. */
export const DARK_PATTERNS = [
  gate ? `Seedance 2.5 starts at the $${gate.monthly} plan` : "Seedance 2.5 needs a pricier plan",
  "Prices in credits, not dollars",
  "Unused credits expire each cycle",
] as const;
export const OUR_WAY = ["No plan: you pay per clip", "Dollar prices, shown before you generate", "No monthly reset"] as const;

/** True when the visitor asked for less motion: the variants then land on their end state at once. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(q.matches);
    const on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

/** True from the `sm` breakpoint up, for pictures drawn differently on a phone. */
export function useWide(): boolean {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const q = window.matchMedia("(min-width: 640px)");
    setWide(q.matches);
    const on = () => setWide(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return wide;
}

/** Flips to the other side once, `delay` ms after it mounts, unless the visitor got there first. */
export function useAutoFlip(side: Side, go: (s: Side) => void, delay: number, enabled = true) {
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!enabled || touched || side !== "them") return;
    const t = window.setTimeout(() => go("us"), delay);
    return () => clearTimeout(t);
  }, [enabled, touched, side, go, delay]);
  return () => setTouched(true);
}

/** Two options and a pill that travels between them. */
export function Segmented({ value, onChange, className }: { value: Side; onChange: (s: Side) => void; className?: string }) {
  return (
    <div role="tablist" className={cn("relative grid grid-cols-2 rounded-full border border-white/[0.08] bg-black/40 p-0.5 text-[12px] font-medium", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-full transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
          value === "us" ? "translate-x-full bg-accent/15 shadow-[inset_0_0_0_1px_rgba(93,253,140,0.35)]" : "bg-white/[0.08] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]",
        )}
      />
      {(["them", "us"] as const).map((s) => (
        <button
          key={s}
          role="tab"
          type="button"
          aria-selected={value === s}
          onClick={() => onChange(s)}
          className={cn(
            "relative z-10 rounded-full px-3 py-1 transition-colors",
            value === s ? (s === "us" ? "text-accent" : "text-fg") : "text-fg-subtle hover:text-fg-muted",
          )}
        >
          {s === "them" ? "Higgsfield" : "higgsfree"}
        </button>
      ))}
    </div>
  );
}

/** The AI model, the same on both sides: an iridescent ring. `dim` greys it out, `size` in px. */
export function Orb({ size = 56, dim, className }: { size?: number; dim?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative inline-block shrink-0", className)} style={{ width: size, height: size }}>
      <span
        className={cn("absolute inset-0 animate-[welcome-spin_6s_linear_infinite] rounded-full blur-[6px]", dim ? "opacity-30 grayscale" : "opacity-90")}
        style={{ background: "conic-gradient(from 0deg, #5dfd8c, #67e8f9, #818cf8, #e879f9, #5dfd8c)" }}
      />
      <span
        className={cn("absolute inset-[3px] animate-[welcome-spin_6s_linear_infinite] rounded-full", dim && "grayscale")}
        style={{ background: "conic-gradient(from 0deg, #5dfd8c, #67e8f9, #818cf8, #e879f9, #5dfd8c)" }}
      />
      <span className="absolute inset-[6px] rounded-full bg-[#0b0b0d]" />
      <span className="absolute inset-[6px] rounded-full bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.10),transparent_60%)]" />
    </span>
  );
}

/** A small rounded label; `tone` colours it. */
export function Chip({ children, tone, n, className }: { children: ReactNode; tone: Side; n?: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] leading-[18px]",
        tone === "them" ? "border-danger/25 bg-danger/[0.06] text-[#fca5a5]" : "border-accent/25 bg-accent/[0.06] text-accent",
        className,
      )}
    >
      {n !== undefined ? <Badge n={n} /> : null}
      {children}
    </span>
  );
}

/** A numbered red dot that ties a mark on the picture to its line in the legend. */
export function Badge({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("grid size-4 shrink-0 place-items-center rounded-full bg-danger text-[10px] font-bold leading-none text-[#1a0606] tabular-nums", className)}>
      {n}
    </span>
  );
}

/** The "Dark patterns" line under a picture; `numbered` ties each chip to a badge drawn on it. */
export function DarkPatternsRow({ numbered, className }: { numbered?: boolean; className?: string }) {
  return (
    <div className={cn("mt-3 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2", className)}>
      <span className="text-label text-danger">Dark patterns</span>
      {DARK_PATTERNS.map((d, i) => (
        <Chip key={d} tone="them" n={numbered ? i + 1 : undefined} className="self-start">
          {d}
        </Chip>
      ))}
    </div>
  );
}

/** The faint dot grid the pictures sit on. */
export const DOT_GRID = "bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:14px_14px]";
