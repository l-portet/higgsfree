import type { CSSProperties, ReactNode } from "react";
import { ArrowDown, Check, Hourglass, Lock } from "lucide-react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";

const rise = (i: number): CSSProperties => ({ animation: `welcome-rise 420ms cubic-bezier(0.2,0.8,0.2,1) ${120 + i * 70}ms both` });

/** One bento cell: a label on top, the widget in the middle, a line under it. */
function Card({ label, tone, children, foot, i }: { label: ReactNode; tone: "them" | "us"; children: ReactNode; foot: ReactNode; i: number }) {
  return (
    <section style={rise(i)} className="flex flex-col rounded-[20px] border border-white/[0.06] bg-[#121214] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
      <div className="flex items-center gap-1.5 px-1 text-[11.5px] font-medium">
        <span className={cn("size-1.5 rounded-full", tone === "them" ? "bg-danger" : "bg-accent shadow-[0_0_8px_#5dfd8c]")} />
        <span className={tone === "them" ? "text-[#fca5a5]" : "text-accent"}>{label}</span>
      </div>
      <div className="mt-2.5 flex flex-1 flex-col justify-center">{children}</div>
      <p className="mt-2.5 px-1 text-caption">{foot}</p>
    </section>
  );
}

/** bencho's "You pay / You receive" box. */
function Pane({ caption, value, unit, sub, tag }: { caption: string; value: string; unit?: string; sub: string; tag: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-2 rounded-[14px] border border-white/[0.05] bg-[#1a1a1d] px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
      <div className="min-w-0">
        <div className="text-[11.5px] text-fg-subtle">{caption}</div>
        <div className="mt-0.5 flex items-baseline gap-1">
          <span className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-fg tabular-nums">{value}</span>
          {unit ? <span className="text-[13px] text-fg-muted">{unit}</span> : null}
        </div>
        <div className="truncate text-[11.5px] text-fg-subtle">{sub}</div>
      </div>
      {tag}
    </div>
  );
}

function Swap({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  return (
    <div className="relative flex flex-col gap-1">
      {top}
      <span className="absolute left-1/2 top-1/2 z-10 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-[#121214] bg-[#26262a] text-fg-muted">
        <ArrowDown size={13} strokeWidth={2.25} aria-hidden="true" />
      </span>
      {bottom}
    </div>
  );
}

function Tag({ children, tone }: { children: ReactNode; tone: "them" | "us" | "plain" }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium",
        tone === "them" && "bg-danger/10 text-[#fca5a5]",
        tone === "us" && "bg-accent/10 text-accent",
        tone === "plain" && "bg-white/[0.06] text-fg-muted",
      )}
    >
      {children}
    </span>
  );
}

/** Which Higgsfield plans carry Seedance 2.5, as a segmented control with the first one locked. */
function PlanGate({ n }: VariantProps) {
  const plans = n?.plans ?? [];
  const gate = n?.plan.plan;
  const gateIndex = plans.findIndex((p) => p.plan === gate);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-1 rounded-[14px] border border-white/[0.05] bg-[#1a1a1d] p-1">
        {plans.map((p, i) => {
          const locked = gateIndex >= 0 && i < gateIndex;
          return (
            <div
              key={p.plan}
              className={cn(
                "rounded-[10px] px-2 py-2 text-center",
                locked ? "bg-transparent" : p.plan === gate ? "bg-[#2a2a2f] shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]" : "",
              )}
            >
              <div className={cn("text-[12px] font-medium", locked ? "text-fg-subtle" : "text-fg")}>{p.plan}</div>
              <div className="text-[11.5px] text-fg-subtle tabular-nums">${p.monthly}/mo</div>
              <div className={cn("mt-1 flex items-center justify-center gap-1 text-[10.5px]", locked ? "text-[#fca5a5]" : "text-fg-muted")}>
                {locked ? <Lock size={10} strokeWidth={2.5} aria-hidden="true" /> : <Check size={10} strokeWidth={3} aria-hidden="true" />}
                Seedance 2.5
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-center gap-1.5 rounded-[14px] border border-accent/20 bg-accent/[0.06] px-3 py-2 text-[12px] font-medium text-accent">
        <Check size={12} strokeWidth={3} aria-hidden="true" />
        higgsfree: no plan to unlock a model
      </div>
    </div>
  );
}

/** Where one Seedance 2.5 clip lands at each provider, as ticks on a ruler; Higgsfield's has no dollar price to plot. */
function Ruler({ n }: VariantProps) {
  const providers = n?.providers ?? [];
  const lo = 1;
  const hi = 3;
  const at = (v: number) => `${((Math.min(Math.max(v, lo), hi) - lo) / (hi - lo)) * 100}%`;
  return (
    <div className="space-y-2">
      <div className="rounded-[14px] border border-white/[0.05] bg-[#1a1a1d] px-3.5 pb-2.5 pt-3">
        <div className="flex items-baseline justify-between text-[11.5px] text-fg-subtle">
          <span>higgsfree, by provider</span>
          {n ? <span className="font-medium text-accent tabular-nums">{`${usd(n.clip.min)}–${usd(n.clip.max).slice(1)}`}</span> : null}
        </div>
        <div className="relative mt-3 h-9">
          {/* bencho's tick ruler: 41 ticks from $1 to $3. */}
          <div className="absolute inset-x-0 top-0 flex h-4 justify-between">
            {Array.from({ length: 41 }, (_, i) => (
              <span key={i} className={cn("w-px", i % 10 === 0 ? "h-4 bg-white/30" : "h-2.5 bg-white/12")} />
            ))}
          </div>
          {providers.map((p, i) => (
            <span
              key={p.id}
              title={`${p.name}: ${usd(p.price)}`}
              style={{ left: at(p.price), ...rise(4 + i) }}
              className={cn("absolute top-0.5 size-3 -translate-x-1/2 rounded-full border-2 border-[#1a1a1d]", p.id === "openrouter" ? "bg-accent shadow-[0_0_10px_#5dfd8c]" : "bg-accent/60")}
            />
          ))}
          <div className="absolute inset-x-0 bottom-0 flex justify-between text-[10.5px] text-fg-subtle tabular-nums">
            <span>$1</span>
            <span>$2</span>
            <span>$3</span>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between rounded-[14px] border border-dashed border-danger/25 px-3.5 py-2.5 text-[11.5px]">
        <span className="text-fg-subtle">Higgsfield</span>
        <span className="font-medium text-[#fca5a5]">? credits a clip, not published</span>
      </div>
    </div>
  );
}

/** B: four small widgets after bencho.dev: what you pay and get on each side, the plan gate, and the price ruler. */
export function BentoVariant({ n }: VariantProps) {
  const plan = n?.plan;
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>The same AI models. What you pay, and what you get for it.</DialogDescription>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <Card i={0} tone="them" label={`Higgsfield, ${plan?.plan ?? "a"} plan`} foot={<>The first plan with Seedance 2.5.</>}>
          <Swap
            top={<Pane caption="You pay" value={plan ? `$${plan.monthly}` : "—"} unit="/month" sub="billed every month" tag={<Tag tone="plain">USD</Tag>} />}
            bottom={
              <Pane
                caption="You get"
                value={plan ? plan.credits.toLocaleString("en-US") : "—"}
                unit="credits"
                sub="not dollars"
                tag={
                  <Tag tone="them">
                    <Hourglass size={11} aria-hidden="true" /> expire
                  </Tag>
                }
              />
            }
          />
        </Card>

        <Card i={1} tone="us" label="higgsfree, your own key" foot={<>Paid to the provider. higgsfree adds nothing.</>}>
          <Swap
            top={<Pane caption="You pay" value={n ? usd(n.clipOpenRouter) : "—"} unit="a clip" sub="OpenRouter's list price" tag={<Tag tone="plain">USD</Tag>} />}
            bottom={
              <Pane
                caption="You get"
                value="1"
                unit="clip"
                sub="Seedance 2.5, 5 s, 720p"
                tag={
                  <Tag tone="us">
                    <Check size={11} strokeWidth={3} aria-hidden="true" /> yours
                  </Tag>
                }
              />
            }
          />
        </Card>

        <Card i={2} tone="them" label="Dark pattern: the plan gate" foot={<>On Higgsfield the model you want decides the plan you pay for.</>}>
          <PlanGate n={n} />
        </Card>

        <Card i={3} tone="them" label="Dark pattern: credit prices" foot={<>A dollar price you can compare, against a credit count you can&apos;t.</>}>
          <Ruler n={n} />
        </Card>
      </div>
    </>
  );
}
