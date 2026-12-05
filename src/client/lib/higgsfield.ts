/**
 * Higgsfield's US plans, from higgsfield.ai/pricing (its `pricing.md`, "Last updated: 2026-12-02"), read
 * 2 December 2026. Higgsfield reprices often: re-read the page before changing anything here. Shown on
 * /higgsfield-alternative and in the welcome dialog.
 */
export const HIGGSFIELD_SOURCE_DATE = "2 December 2026";

export interface HiggsfieldPlan {
  plan: string;
  price: string;
  credits: number;
  /** USD a month, billed monthly. */
  monthly: number;
  /** USD a month, billed annually, when the plan offers it. */
  annual?: number;
}

export const HIGGSFIELD_PLANS: readonly HiggsfieldPlan[] = [
  { plan: "Starter", price: "$19/mo", credits: 270, monthly: 19 },
  { plan: "Plus", price: "$59/mo ($45/mo billed annually)", credits: 1200, monthly: 59, annual: 45 },
  { plan: "Ultra", price: "$129/mo ($90/mo billed annually)", credits: 3000, monthly: 129, annual: 90 },
];

/** Seedance 2.5 starts at this plan; Starter only has Seedance 2.0 Fast and 2.0 Mini (same page, same date). */
export const HIGGSFIELD_SEEDANCE_PLAN = "Plus";
export const HIGGSFIELD_SEEDANCE_NOTE = "Not on Starter (Seedance 2.0 Fast and 2.0 Mini only); all Seedance models from Plus";

export function higgsfieldPlan(name: string): HiggsfieldPlan | undefined {
  return HIGGSFIELD_PLANS.find((p) => p.plan === name);
}

/** "$19 to $129 a month": the monthly-billed range across the plans. */
export function higgsfieldMonthlyRange(): string {
  const prices = HIGGSFIELD_PLANS.map((p) => p.monthly);
  return `$${Math.min(...prices)} to $${Math.max(...prices)} a month`;
}
