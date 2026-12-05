import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { usd } from "./data";

/** A label pinned on the picture, at a share of its width and height. `wide` ones hide on phones, where they would collide. */
function Callout({ x, y, children, tone, wide }: { x: number; y: number; children: string; tone: "them" | "us" | "leak"; wide?: boolean }) {
  return (
    <span
      className={cn(
        "absolute whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 backdrop-blur-sm",
        tone === "us" ? "border-accent/40 bg-black/60 text-accent" : tone === "leak" ? "border-danger/40 bg-black/60 text-danger" : "border-white/15 bg-black/60 text-fg",
        wide && "hidden sm:block",
      )}
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      {children}
    </span>
  );
}

/** D: one 3D picture does the talking: a leaking machine of plans and credits, and a straight glass pipe. */
export function MachinesVariant({ n }: VariantProps) {
  const plan = n ? `$${n.plan.monthly} a month in` : "A plan goes in";
  const clip = n ? `${usd(n.clipOpenRouter)} a clip in` : "Per clip in";
  return (
    <>
      <DialogTitle>Same models. Less machinery.</DialogTitle>
      <DialogDescription>Higgsfield runs your money through plans and credits. higgsfree hands it straight to the provider.</DialogDescription>

      <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded-card border border-border bg-[#09090b]">
        <img src="/welcome/machines.webp" alt="" width={1600} height={900} className="size-full object-cover" draggable={false} />
        <Callout x={30} y={4} tone="them">
          {plan}
        </Callout>
        <Callout x={51} y={30} tone="leak">
          markup
        </Callout>
        <Callout x={1.5} y={68} tone="leak" wide>
          credits expire
        </Callout>
        <Callout x={38} y={86} tone="them" wide>
          a trickle reaches the model
        </Callout>
        <Callout x={61} y={4} tone="us">
          {clip}
        </Callout>
        <Callout x={57} y={78} tone="us">
          100% to the provider
        </Callout>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <div className="text-[13px] font-medium text-fg">Higgsfield</div>
          <p className="mt-0.5 text-meta">
            <span className="text-danger">Dark patterns:</span> better models behind bigger plans, prices in credits, unused credits that expire.
          </p>
        </div>
        <div>
          <div className="text-[13px] font-medium text-accent">higgsfree</div>
          <p className="mt-0.5 text-meta">Your own key, the provider&apos;s price per clip, nothing on top and nothing that expires.</p>
        </div>
      </div>
    </>
  );
}
