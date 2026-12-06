import type { ReactNode } from "react";
import { Check, CreditCard, KeyRound, User, X } from "lucide-react";
import { IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { Orb, type Side } from "./parts";

/** The catalog's size, counted like the README and the About sections: upscalers and hidden entries aside. */
const MODELS = IMAGE_MODELS.filter((m) => !m.caps.upscale).length + VIDEO_MODELS.filter((m) => !m.caps.upscale && !m.hidden).length;

function Tile({ children, tone }: { children: ReactNode; tone: Side | "neutral" }) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-[13px] border",
        tone === "them" && "border-danger/30 bg-danger/[0.08] text-[#fca5a5]",
        tone === "us" && "border-accent/35 bg-accent/[0.1] text-accent",
        tone === "neutral" && "border-white/10 bg-white/[0.04] text-fg-muted",
      )}
    >
      {children}
    </span>
  );
}

function Node({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
      {icon}
      <span className="text-[11.5px] leading-[14px] text-fg-muted">{label}</span>
    </div>
  );
}

/** A link between two nodes, level with their icons. higgsfree's carries a light running along it. */
function Line({ tone }: { tone: Side }) {
  return (
    <span aria-hidden="true" className="relative mt-[21px] h-0.5 min-w-4 flex-1 self-start overflow-hidden rounded-full">
      <span className={cn("absolute inset-0", tone === "them" ? "bg-white/15" : "bg-accent/40")} />
      {tone === "us" ? (
        <span className="absolute inset-0 animate-[welcome-flow-x_1.6s_linear_infinite] bg-[linear-gradient(90deg,transparent,#eafff1,transparent)] bg-[length:40%_100%] bg-no-repeat" />
      ) : null}
    </span>
  );
}

function Point({ tone, children }: { tone: Side; children: ReactNode }) {
  return (
    <li className="flex gap-2 text-[13px] leading-5 text-fg">
      <span className={cn("mt-0.5 grid size-4 shrink-0 place-items-center rounded-full", tone === "them" ? "bg-danger/15 text-danger" : "bg-accent/15 text-accent")}>
        {tone === "them" ? <X size={10} strokeWidth={3.5} /> : <Check size={10} strokeWidth={3.5} />}
      </span>
      <span>{children}</span>
    </li>
  );
}

function Card({ side, children, diagram }: { side: Side; children: ReactNode; diagram: ReactNode }) {
  const them = side === "them";
  return (
    <div
      className={cn(
        "flex flex-col rounded-card border p-4",
        them ? "border-white/[0.07] bg-white/[0.02]" : "border-accent/25 bg-accent/[0.04] shadow-[0_0_40px_-20px_rgba(93,253,140,0.5)]",
      )}
    >
      <div className={cn("font-mono text-[11px] uppercase tracking-[0.14em]", them ? "text-[#fca5a5]" : "text-accent")}>{them ? "Higgsfield" : "higgsfree"}</div>
      <div className="mt-4 flex items-start">{diagram}</div>
      <ul className="mt-4 flex flex-col gap-2 border-t border-white/[0.06] pt-4">{children}</ul>
    </div>
  );
}

/** K: the plainest version. Two cards: who stands between you and the model, and three lines each. */
export function SimpleVariant({ n }: VariantProps) {
  const prices = n?.plans.map((p) => p.monthly) ?? [];
  const plan = prices.length ? `$${Math.min(...prices)}–${Math.max(...prices)} plan` : "Monthly plan";
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>The same AI models, without the subscription in between.</DialogDescription>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Card
          side="them"
          diagram={
            <>
              <Node icon={<Tile tone="neutral"><User size={19} strokeWidth={1.75} /></Tile>} label="You" />
              <Line tone="them" />
              <Node icon={<Tile tone="them"><CreditCard size={19} strokeWidth={1.75} /></Tile>} label={plan} />
              <Line tone="them" />
              <Node icon={<Orb size={44} dim />} label="AI model" />
            </>
          }
        >
          <Point tone="them">&ldquo;Unlimited&rdquo; only on some models, some for 7 days</Point>
          <Point tone="them">A plan to pay every month</Point>
          <Point tone="them">Credits you don&apos;t use expire each cycle</Point>
        </Card>

        <Card
          side="us"
          diagram={
            <>
              <Node icon={<Tile tone="us"><KeyRound size={19} strokeWidth={1.75} /></Tile>} label="You, your key" />
              <Line tone="us" />
              <Node icon={<Orb size={44} />} label="AI model" />
            </>
          }
        >
          <Point tone="us">The provider&apos;s price: you bring your own keys</Point>
          <Point tone="us">{MODELS} image and video models</Point>
          <Point tone="us">Free and open source. Our internal tool, published because we liked the domain</Point>
        </Card>
      </div>
    </>
  );
}
