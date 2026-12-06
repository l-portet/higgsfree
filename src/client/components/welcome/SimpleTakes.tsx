import type { CSSProperties, ReactNode } from "react";
import { CreditCard, KeyRound, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { Orb, type Side } from "./parts";
import { Line, Node, Point, THEM_POINTS, Tile, US_POINTS, planLabel } from "./SimpleVariant";

/*
 * Three more looks for K: the same words and the same two little diagrams, dressed differently.
 * L splits one panel in two, M runs the two paths as lanes, N puts higgsfree in the spotlight.
 */

function Header() {
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>The same AI models, without the subscription in between.</DialogDescription>
    </>
  );
}

/** Higgsfield's path: you, a plan, the model. `big` draws it larger. */
function ThemPath({ n, big }: VariantProps & { big?: boolean }) {
  const size = big ? 52 : 44;
  const tile = big ? "size-[52px] rounded-[15px]" : undefined;
  return (
    <div className="flex items-start">
      <Node icon={<Tile tone="neutral" className={tile}><User size={big ? 21 : 19} strokeWidth={1.75} /></Tile>} label="You" />
      <Line tone="them" className={big ? "mt-[25px]" : undefined} />
      <Node icon={<Tile tone="them" className={tile}><CreditCard size={big ? 21 : 19} strokeWidth={1.75} /></Tile>} label={planLabel(n)} />
      <Line tone="them" className={big ? "mt-[25px]" : undefined} />
      <Node icon={<Orb size={size} dim />} label="AI model" />
    </div>
  );
}

/** higgsfree's: you with your key, the model. */
function UsPath({ big }: { big?: boolean }) {
  const size = big ? 52 : 44;
  return (
    <div className="flex items-start">
      <Node icon={<Tile tone="us" className={big ? "size-[52px] rounded-[15px]" : undefined}><KeyRound size={big ? 21 : 19} strokeWidth={1.75} /></Tile>} label="You, your key" />
      <Line tone="us" className={big ? "mt-[25px]" : undefined} />
      <Node icon={<Orb size={size} />} label="AI model" />
    </div>
  );
}

function Points({ side, className, item }: { side: Side; className?: string; item?: string }) {
  return (
    <ul className={cn("flex flex-col gap-2", className)}>
      {(side === "them" ? THEM_POINTS : US_POINTS).map((p, i) => (
        <Point key={i} tone={side} className={item}>
          {p}
        </Point>
      ))}
    </ul>
  );
}

/** A wordmark-sized name for each side. */
function Name({ side, sub }: { side: Side; sub: string }) {
  return (
    <div>
      <div className={cn("text-[17px] font-semibold tracking-[-0.01em]", side === "them" ? "text-white/70" : "text-accent [text-shadow:0_0_18px_rgba(93,253,140,0.45)]")}>
        {side === "them" ? "Higgsfield" : "higgsfree"}
      </div>
      <div className="text-[12px] text-fg-subtle">{sub}</div>
    </div>
  );
}

/** L: one panel cut in two. Higgsfield's half is dim, higgsfree's is lit from above; a "vs" sits on the seam. */
export function SplitVariant({ n }: VariantProps) {
  return (
    <>
      <Header />
      <div className="relative mt-5 grid overflow-hidden rounded-[20px] border border-white/[0.08] sm:grid-cols-2">
        <section className="relative bg-[#0c0c0e] p-5 sm:p-6">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_0%_0%,rgba(248,113,113,0.09),transparent_70%)]" />
          <div className="relative">
            <Name side="them" sub="A subscription" />
            <div className="mt-6">
              <ThemPath n={n} big />
            </div>
            <Points side="them" className="mt-6" />
          </div>
        </section>
        <section className="relative border-t border-white/[0.08] bg-[#07110b] p-5 sm:border-l sm:border-t-0 sm:p-6">
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_100%_0%,rgba(93,253,140,0.16),transparent_70%)]" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(93,253,140,0.6),transparent)]" />
          <div className="relative">
            <Name side="us" sub="Your own keys" />
            <div className="mt-6">
              <UsPath big />
            </div>
            <Points side="us" className="mt-6" />
          </div>
        </section>
        <span className="absolute left-1/2 top-7 hidden size-9 -translate-x-1/2 place-items-center rounded-full border border-white/[0.1] bg-[#101012] text-[11px] font-semibold uppercase tracking-[0.08em] text-fg-subtle sm:grid">
          vs
        </span>
      </div>
    </>
  );
}

/** M: two lanes, one above the other, each with its path and its three lines side by side. */
export function LanesSimpleVariant({ n }: VariantProps) {
  const lane = (side: Side, path: ReactNode) => (
    <div
      className={cn(
        "grid gap-4 rounded-[18px] border p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] sm:items-center sm:gap-6 sm:p-5",
        side === "them"
          ? "border-white/[0.07] bg-[#0d0d0f]"
          : "border-accent/25 bg-[linear-gradient(120deg,rgba(93,253,140,0.09),rgba(93,253,140,0.02)_60%)] shadow-[0_0_50px_-24px_rgba(93,253,140,0.6)]",
      )}
    >
      <div>
        <div className={cn("mb-3 font-mono text-[11px] uppercase tracking-[0.14em]", side === "them" ? "text-[#fca5a5]" : "text-accent")}>
          {side === "them" ? "Higgsfield" : "higgsfree"}
        </div>
        {path}
      </div>
      <Points side={side} className="sm:border-l sm:border-white/[0.06] sm:pl-6" />
    </div>
  );
  return (
    <>
      <Header />
      <div className="mt-5 flex flex-col gap-2.5">
        {lane("them", <ThemPath n={n} />)}
        {lane("us", <UsPath />)}
      </div>
    </>
  );
}

const BEAM: CSSProperties = {
  background: "conic-gradient(from var(--beam), transparent 0deg 250deg, rgba(93,253,140,0.25) 290deg, #5dfd8c 330deg, #eafff1 345deg, transparent 360deg)",
  animation: "welcome-beam 4s linear infinite",
};

/** N: higgsfree in the spotlight, with a light running round its border; Higgsfield beside it, smaller and grey. */
export function SpotlightVariant({ n }: VariantProps) {
  return (
    <>
      <Header />
      <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="order-2 flex flex-col rounded-[20px] border border-white/[0.06] bg-[#0d0d0f] p-4 sm:order-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-fg-subtle">Higgsfield</div>
          <div className="mt-4 opacity-80 grayscale-[0.5]">
            <ThemPath n={n} />
          </div>
          <Points side="them" className="mt-4 border-t border-white/[0.06] pt-4" item="text-[12.5px] text-fg-muted" />
        </div>

        <div className="order-1 rounded-[20px] p-px sm:order-2" style={BEAM}>
          <div className="relative flex h-full flex-col overflow-hidden rounded-[19px] bg-[#06120a] p-5">
            <span aria-hidden="true" className="pointer-events-none absolute -right-1/4 -top-1/2 size-[110%] rounded-full bg-[radial-gradient(circle,rgba(93,253,140,0.22),transparent_62%)] blur-2xl" />
            <div className="relative">
              <Name side="us" sub="Bring your own keys" />
              <div className="mt-5">
                <UsPath big />
              </div>
              <Points side="us" className="mt-5 border-t border-accent/15 pt-4" item="text-[14px] leading-[21px]" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
