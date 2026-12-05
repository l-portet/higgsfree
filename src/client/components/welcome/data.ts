/**
 * The sourced numbers every welcome variant draws on. Higgsfield's come from lib/higgsfield.ts (read off its
 * pricing page), ours from the /pay-per-clip tables. Nothing here is invented: where a figure is unknown (credits
 * per clip, Higgsfield's margin) the variants say so instead of guessing.
 */
import { CLIP_TABLES, cellPrice, clipPriceTables, columnRange, findTable } from "@/lib/clip-prices";
import { formatUsd } from "@/lib/format";
import { HIGGSFIELD_SEEDANCE_PLAN, higgsfieldPlan, type HiggsfieldPlan } from "@/lib/higgsfield";

export interface WelcomeNumbers {
  /** The cheapest Higgsfield plan with Seedance 2.5 (Plus). */
  plan: HiggsfieldPlan;
  /** One 5-second 720p Seedance 2.5 clip with sound, across the providers. */
  clip: { min: number; max: number };
  /** The same clip on OpenRouter, the provider the composer quotes by default, to the cent ($1.16): sums of it then add up on screen. */
  clipOpenRouter: number;
}

/** Undefined rather than a throw: this runs on a first visit, and every variant reads without the figures. */
export function welcomeNumbers(): WelcomeNumbers | undefined {
  try {
    const plan = higgsfieldPlan(HIGGSFIELD_SEEDANCE_PLAN);
    const table = findTable(clipPriceTables(undefined, new Date(), CLIP_TABLES.filter((t) => t.id === "seedance")), "seedance");
    const clip = columnRange(table, "720");
    const openRouter = cellPrice(table, "720", "openrouter") ?? clip?.min;
    if (!plan || !clip || openRouter === undefined) return undefined;
    return { plan, clip, clipOpenRouter: Math.round(openRouter * 100) / 100 };
  } catch {
    return undefined;
  }
}

/** "$1.05–2.84", or one price when every provider agrees. */
export const priceRange = ({ min, max }: { min: number; max: number }): string =>
  min === max ? formatUsd(min) : `${formatUsd(min)}–${formatUsd(max).slice(1)}`;

export const usd = (n: number): string => formatUsd(n);
