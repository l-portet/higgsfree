import type { ReactNode } from "react";
import { Check, CreditCard, KeyRound, User, X } from "lucide-react";
import { IMAGE_MODELS, VIDEO_MODELS } from "@shared/models";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { Orb, type Side } from "./parts";

/** The catalog's size, counted like the README and the About sections: upscalers and hidden entries aside. */
export const MODELS = IMAGE_MODELS.filter((m) => !m.caps.upscale).length + VIDEO_MODELS.filter((m) => !m.caps.upscale && !m.hidden).length;

/** The same three lines on every take of K, so they differ in looks only. */
export const THEM_POINTS: ReactNode[] = [
  <>&ldquo;Unlimited&rdquo; only on some models, some for 7 days</>,
  "A plan to pay every month",
  "Credits you don't use expire each cycle",
];
export const US_POINTS: ReactNode[] = [
  "The provider's price: you bring your own keys",
  `${MODELS} image and video models`,
  "Free and open source. Our internal tool, published because we liked the domain",
];

export const planLabel = (n: VariantProps["n"]): string => {
  const prices = n?.plans.map((p) => p.monthly) ?? [];
  return prices.length ? `$${Math.min(...prices)}–${Math.max(...prices)} plan` : "Monthly plan";
};

export function Tile({ children, tone, className }: { children: ReactNode; tone: Side | "neutral"; className?: string }) {
  return (
    <span
      className={cn(
        "grid size-11 shrink-0 place-items-center rounded-[13px] border",
        className,
        tone === "them" && "border-danger/30 bg-danger/[0.08] text-[#fca5a5]",
        tone === "us" && "border-accent/35 bg-accent/[0.1] text-accent",
        tone === "neutral" && "border-white/10 bg-white/[0.04] text-fg-muted",
      )}
    >
      {children}
    </span>
  );
}

export function Node({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex w-16 shrink-0 flex-col items-center gap-1.5 text-center">
      {icon}
      <span className="text-[11.5px] leading-[14px] text-fg-muted">{label}</span>
    </div>
  );
}

/** A link between two nodes, level with their icons. higgsfree's carries a light running along it. */
export function Line({ tone, className }: { tone: Side; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative mt-[21px] h-0.5 min-w-4 flex-1 self-start overflow-hidden rounded-full", className)}>
      <span className={cn("absolute inset-0", tone === "them" ? "bg-white/15" : "bg-accent/40")} />
      {tone === "us" ? (
        <span className="absolute inset-0 animate-[welcome-flow-x_1.6s_linear_infinite] bg-[linear-gradient(90deg,transparent,#eafff1,transparent)] bg-[length:40%_100%] bg-no-repeat" />
      ) : null}
    </span>
  );
}

export function Point({ tone, children, className }: { tone: Side; children: ReactNode; className?: string }) {
  return (
    <li className={cn("flex gap-2 text-[13px] leading-5 text-fg", className)}>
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
  const plan = planLabel(n);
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
          {THEM_POINTS.map((p, i) => (
            <Point key={i} tone="them">
              {p}
            </Point>
          ))}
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
          {US_POINTS.map((p, i) => (
            <Point key={i} tone="us">
              {p}
            </Point>
          ))}
        </Card>
      </div>
    </>
  );
}
