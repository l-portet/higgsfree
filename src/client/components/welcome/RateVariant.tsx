import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import type { VariantProps } from "../WelcomeDialog";
import { priceRange, usd } from "./data";
import { DarkPatternsRow, useReducedMotion } from "./parts";

const DIGITS = "0123456789$.";
/** For the cells that never land: symbols only, so no frame of them reads as a price. */
const NOISE = "?#%&*@!";
const pick = (set: string) => set[Math.floor(Math.random() * set.length)] ?? "?";

/**
 * One split-flap cell. It shuffles, then lands on `ch` after `land` ms. With `land` null it never lands for good: it
 * shuffles, rests on "?", and shuffles again, which is the point of the board.
 */
function Flap({ ch, land, tone }: { ch: string; land: number | null; tone: "them" | "us" | "plain" }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(" ");
  useEffect(() => {
    if (reduced) {
      setShown(ch);
      return;
    }
    let shuffling = true;
    const timers: number[] = [];
    const set = land === null ? NOISE : DIGITS;
    const tick = window.setInterval(() => shuffling && setShown(pick(set)), 70);
    if (land !== null) {
      timers.push(
        window.setTimeout(() => {
          shuffling = false;
          setShown(ch);
        }, land),
      );
    } else {
      const round = () => {
        shuffling = true;
        timers.push(
          window.setTimeout(() => {
            shuffling = false;
            setShown("?");
            timers.push(window.setTimeout(round, 1900));
          }, 1100),
        );
      };
      round();
    }
    return () => {
      clearInterval(tick);
      timers.forEach(clearTimeout);
    };
  }, [ch, land, reduced]);
  return (
    <span
      className={cn(
        "relative inline-grid h-[27px] w-[18px] place-items-center overflow-hidden rounded-[4px] bg-[linear-gradient(180deg,#1d1d21_50%,#161619_50%)] font-mono text-[14px] font-semibold tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_1px_0_rgba(0,0,0,0.7)] sm:h-[32px] sm:w-[22px] sm:text-[17px]",
        tone === "them" && "text-[#fca5a5]",
        tone === "us" && "text-accent [text-shadow:0_0_10px_rgba(93,253,140,0.6)]",
        tone === "plain" && "text-white/85",
      )}
    >
      {shown}
      <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-black/70" />
    </span>
  );
}

function Word({ text, land, tone, label }: { text: string; land: number | null; tone: "them" | "us" | "plain"; label: string }) {
  return (
    <span className="inline-flex gap-[2px]" role="img" aria-label={label}>
      {[...text].map((ch, i) => (
        <Flap key={i} ch={ch} land={land === null ? null : land + i * 90} tone={tone} />
      ))}
    </span>
  );
}

const HEAD = "font-mono text-[10px] uppercase leading-[14px] tracking-[0.12em] text-fg-subtle sm:text-[10.5px]";

/**
 * J: an exchange board. A Higgsfield credit has a price you can work out from the plans (billed monthly); a clip in
 * credits has none to read, so those cells never settle. On higgsfree the clip cell lands on the provider's price.
 * No line or sign joins a credit's price to a clip's: that would invite a credits-per-clip figure nobody published.
 */
export function RateVariant({ n }: VariantProps) {
  const seedanceAt = n ? n.plans.findIndex((p) => p.plan === n.plan.plan) : -1;
  return (
    <>
      <DialogTitle>How higgsfree works</DialogTitle>
      <DialogDescription>On Higgsfield you can work out what a credit costs, but not what a clip costs.</DialogDescription>

      <div className="mt-5 rounded-card border border-white/[0.07] bg-[#0b0b0d] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 gap-y-2.5 sm:gap-x-8">
          <span className={HEAD}>Plan</span>
          <span className={HEAD}>
            1 credit
            <br />
            <span className="normal-case tracking-normal">billed monthly</span>
          </span>
          <span className={HEAD}>
            1 Seedance 2.5
            <br />
            clip
          </span>

          <span className="col-span-3 mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#fca5a5]">Higgsfield</span>
          {n ? (
            n.plans.map((p, row) => {
              const cents = `${((p.monthly / p.credits) * 100).toFixed(1)}¢`;
              return (
                <div key={p.plan} className="contents">
                  <span className="min-w-0 text-[13px] text-fg">
                    {p.plan}
                    <span className="block text-[11px] text-fg-subtle">${p.monthly} a month</span>
                  </span>
                  <Word text={cents} land={400 + row * 160} tone="plain" label={`${cents} a credit`} />
                  {row < seedanceAt ? (
                    <span className="text-[11.5px] leading-4 text-fg-subtle">
                      Not on
                      <br />
                      this plan
                    </span>
                  ) : (
                    <Word text="???" land={null} tone="them" label="Not published" />
                  )}
                </div>
              );
            })
          ) : (
            <span className="col-span-3 text-[13px] text-fg-subtle">Credits, at a price that depends on the plan.</span>
          )}

          <span className="col-span-3 mt-2 border-t border-white/[0.07] pt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-accent">higgsfree</span>
          <span className="min-w-0 text-[13px] text-fg">
            OpenRouter
            <span className="block text-[11px] text-fg-subtle">your own key</span>
          </span>
          <span className="text-[11.5px] leading-4 text-fg-subtle">
            No
            <br />
            credits
          </span>
          {n ? <Word text={usd(n.clipOpenRouter)} land={1100} tone="us" label={`${usd(n.clipOpenRouter)} a clip`} /> : <span className="text-[13px] text-accent">Per clip</span>}
        </div>
        {n ? (
          <p className="mt-3 text-right text-[11.5px] text-fg-subtle">
            The same clip across the providers: {priceRange(n.clip)}
          </p>
        ) : null}
      </div>

      <DarkPatternsRow />
    </>
  );
}
