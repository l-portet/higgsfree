import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";

/** A torn bottom edge: a zigzag mask along the bottom of the paper. */
const TORN: CSSProperties = {
  mask: "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 14px 100%",
  WebkitMask: "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 14px 100%",
};

function Line({ label, value, strong, note }: { label: string; value: ReactNode; strong?: boolean; note?: string }) {
  return (
    <div className={cn(strong && "font-bold")}>
      <div className="flex items-baseline gap-1.5">
        <span>{label}</span>
        <span aria-hidden="true" className="min-w-4 flex-1 -translate-y-[3px] border-b border-dotted border-current opacity-35" />
        <span className="tabular-nums">{value}</span>
      </div>
      {note ? <div className="text-[10px] opacity-55">{note}</div> : null}
    </div>
  );
}

function Stamp({ children, tone }: { children: ReactNode; tone: "them" | "us" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 rotate-[-7deg] whitespace-nowrap rounded-[6px] border-[2.5px] px-2.5 py-1 font-mono text-[15px] font-black uppercase tracking-[0.08em] mix-blend-multiply",
        tone === "them" ? "border-[#c7362f] text-[#c7362f] opacity-85" : "border-[#13893f] text-[#13893f] opacity-80",
      )}
    >
      {children}
    </span>
  );
}

function Receipt({ title, subtitle, tone, children, stamp }: { title: string; subtitle: string; tone: "them" | "us"; children: ReactNode; stamp: string }) {
  return (
    <figure
      className={cn(
        "relative bg-[#efece4] px-4 pb-[74px] pt-4 font-mono text-[11.5px] leading-[1.7] text-[#22211e] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)]",
        tone === "them" ? "sm:rotate-[-1.6deg]" : "sm:rotate-[1.2deg]",
      )}
      style={TORN}
    >
      <figcaption className="text-center">
        <div className="text-[13px] font-black uppercase tracking-[0.14em]">{title}</div>
        <div className="text-[10px] uppercase tracking-[0.1em] opacity-60">{subtitle}</div>
      </figcaption>
      <div aria-hidden="true" className="my-2.5 border-t border-dashed border-current opacity-40" />
      <div className="space-y-0.5">{children}</div>
      <Stamp tone={tone}>{stamp}</Stamp>
    </figure>
  );
}

const Rule = () => <div aria-hidden="true" className="my-2 border-t-2 border-double border-current opacity-50" />;

/** A: the same clip as two printed receipts, Higgsfield's stamped "dark patterns". */
export function ReceiptsVariant({ n }: VariantProps) {
  const clip = n ? usd(n.clipOpenRouter) : "per clip";
  const plan = n ? usd(n.plan.monthly) : "—";
  return (
    <>
      <DialogTitle>Same clip, two receipts</DialogTitle>
      <DialogDescription>One 5-second Seedance 2.5 clip at 720p. Here is what it takes on each side.</DialogDescription>

      <div className="mt-6 grid gap-6 px-1 sm:grid-cols-2 sm:gap-5">
        <Receipt title="Higgsfield" subtitle="Plus plan, monthly" tone="them" stamp="Dark patterns">
          <Line label="Plus plan" value={plan} />
          <Line label="Credits included" value={n ? n.plan.credits.toLocaleString("en-US") : "—"} />
          <Line label="Seedance 2.5 clip" value="? credits" note="Credits per clip aren't published" />
          <Line label="Credits left at month end" value="expire" />
          <Line label="Every month" value={plan} />
          <Rule />
          <Line label="Due today" value={plan} strong />
        </Receipt>

        <Receipt title="Your provider" subtitle="OpenRouter, at its list price" tone="us" stamp="Nothing on top">
          <Line label="Seedance 2.5, 5 s, 720p" value={clip} />
          <Line label="higgsfree fee" value="$0.00" />
          <Line label="Plan" value="none" />
          <Line label="Credits that expire" value="none" />
          <Line label="Next month" value="per clip" />
          <Rule />
          <Line label="Total" value={clip} strong />
        </Receipt>
      </div>
    </>
  );
}
