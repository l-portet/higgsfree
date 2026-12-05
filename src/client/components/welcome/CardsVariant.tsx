import type { CSSProperties, ReactNode } from "react";
import { Check, Hourglass, RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";
import { Chip, DARK_PATTERNS } from "./parts";

function Row({ label, value, tone }: { label: string; value: ReactNode; tone?: "them" | "us" }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-white/[0.07] py-2 text-[12.5px]">
      <span className="text-white/55">{label}</span>
      <span className={cn("flex items-center gap-1 font-medium tabular-nums", tone === "them" ? "text-[#fca5a5]" : tone === "us" ? "text-[#b7ffd0]" : "text-white/85")}>{value}</span>
    </div>
  );
}

/** Higgsfield's side: a subscription, drawn as a plain graphite card. */
function PlanCard({ n }: VariantProps) {
  const plan = n?.plan;
  return (
    <div className="relative flex flex-col overflow-hidden rounded-[22px] border border-white/[0.07] bg-[linear-gradient(160deg,#1d1d21,#111113_60%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
      <span aria-hidden="true" className="absolute inset-x-0 top-[46px] h-5 bg-[#f87171]/[0.07]" />
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#fca5a5]">Higgsfield</span>
        <span className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-white/60">
          <RefreshCw size={10} aria-hidden="true" /> renews monthly
        </span>
      </div>
      <div className="mt-10 text-[11.5px] text-white/45">{plan ? `${plan.plan} plan` : "A plan"}</div>
      <div className="flex items-baseline gap-1">
        <span className="text-[34px] font-semibold leading-[42px] tracking-[-0.03em] text-white/90 tabular-nums">{plan ? `$${plan.monthly}.00` : "—"}</span>
        <span className="text-[13px] text-white/45">/ month</span>
      </div>
      <div className="mt-3">
        <Row label="You get" value={plan ? `${plan.credits.toLocaleString("en-US")} credits` : "credits"} />
        <Row label="A Seedance 2.5 clip" value="? credits" tone="them" />
        <Row
          label="Credits you don't use"
          tone="them"
          value={
            <>
              <Hourglass size={11} aria-hidden="true" /> expire
            </>
          }
        />
      </div>
    </div>
  );
}

const BEAM: CSSProperties = {
  background: "conic-gradient(from var(--beam), transparent 0deg 250deg, rgba(93,253,140,0.25) 290deg, #5dfd8c 330deg, #eafff1 345deg, transparent 360deg)",
  animation: "welcome-beam 3.2s linear infinite",
};

/** higgsfree's side: a paid clip, on libraries.dev-style green waves, with a light running round its border. */
function ClipCard({ n }: VariantProps) {
  return (
    <div className="relative rounded-[22px] p-px" style={BEAM}>
      <div className="relative flex h-full flex-col overflow-hidden rounded-[21px] bg-[#06140c] p-4">
        {/* The waves: blurred blobs drifting under a fine ripple. */}
        <span aria-hidden="true" className="pointer-events-none absolute -left-1/4 -top-1/3 size-[120%] animate-[welcome-drift_9s_ease-in-out_infinite] rounded-full bg-[radial-gradient(circle,rgba(93,253,140,0.45),transparent_60%)] blur-2xl" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-1/2 -right-1/4 size-[110%] animate-[welcome-drift_11s_ease-in-out_-4s_infinite] rounded-full bg-[radial-gradient(circle,rgba(45,212,191,0.35),transparent_60%)] blur-2xl" />
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-radial-gradient(ellipse_at_30%_120%,rgba(255,255,255,0.07)_0_1px,transparent_1px_9px)] opacity-70" />

        <div className="relative flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-accent">higgsfree</span>
          <span className="grid size-6 place-items-center rounded-full bg-accent text-[#04210f] shadow-[0_0_16px_rgba(93,253,140,0.7)]" style={{ animation: "pop-in 300ms cubic-bezier(0.2,0.8,0.2,1) 500ms both" }}>
            <Check size={13} strokeWidth={3.25} aria-hidden="true" />
          </span>
        </div>
        <div className="relative mt-9 text-[11.5px] text-white/55">Paid to OpenRouter</div>
        <div className="relative flex items-baseline gap-1">
          <span className="text-[34px] font-semibold leading-[42px] tracking-[-0.03em] text-white tabular-nums">{n ? usd(n.clipOpenRouter) : "—"}</span>
          <span className="text-[13px] text-white/55">/ clip</span>
        </div>
        <div className="relative mt-3">
          <Row label="You get" value="1 Seedance 2.5 clip" />
          <Row label="Price" value="the provider's list price" tone="us" />
          <Row label="higgsfree's cut" value="$0.00" tone="us" />
        </div>
      </div>
    </div>
  );
}

/** E: two ways to pay for the same clip, as cards: a subscription on Higgsfield, one paid clip on higgsfree. */
export function CardsVariant({ n }: VariantProps) {
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>Two ways to pay for the same Seedance 2.5 clip.</DialogDescription>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <PlanCard n={n} />
        <ClipCard n={n} />
      </div>

      <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2">
        <span className="text-label text-danger">Dark patterns</span>
        {DARK_PATTERNS.map((d) => (
          <Chip key={d} tone="them" className="self-start">
            {d}
          </Chip>
        ))}
      </div>
    </>
  );
}
