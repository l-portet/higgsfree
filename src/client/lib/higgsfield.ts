/**
 * Higgsfield's US plans, from higgsfield.ai/pricing (its `pricing.md`, "Last updated: 2026-12-14"), read 14 December
 * 2026. That update lowered the yearly prices of Plus and every Ultra size again, cut Ultra's first-month offers and
 * added one to Plus; monthly prices and credits stayed the same. The rendered page can show another region's plans (a
 * different Starter): pricing.md is the US record. Higgsfield reprices often (6, 10, 12 and 14 December): re-read the
 * page before changing anything here. Shown on /higgsfield-alternative and in the welcome dialog.
 */
export const HIGGSFIELD_SOURCE_DATE = "14 December 2026";

/**
 * Higgsfield's Terms of Use ("Last updated: October 23, 2026"), read 14 December 2026: the cancelling and refund
 * section of /higgsfield-alternative paraphrases its sections 9.3 (refunds), 9.6 (add-on credits), 10.3 and 10.4
 * (cancelling and its effect).
 */
export const HIGGSFIELD_TERMS_URL = "https://higgsfield.ai/terms-of-use-agreement";
export const HIGGSFIELD_TERMS_DATE = "23 October 2026";

export interface HiggsfieldPlan {
  plan: string;
  price: string;
  credits: number;
  /** USD a month, billed monthly (after any first-month offer). */
  monthly: number;
  /** USD a month, billed annually, when that costs less than monthly. */
  annual?: number;
}

/** One entry per plan name; Ultra is its 3,000-credit size. Yearly prices are paid up front, and Higgsfield shows them as offers below a list price. */
export const HIGGSFIELD_PLANS: readonly HiggsfieldPlan[] = [
  { plan: "Starter", price: "$19/mo", credits: 270, monthly: 19 },
  { plan: "Plus", price: "$47 the first month, then $59/mo; or $30/mo billed yearly ($360)", credits: 1200, monthly: 59, annual: 30 },
  { plan: "Ultra", price: "$79 the first month, then $129/mo; or $45/mo billed yearly ($540)", credits: 3000, monthly: 129, annual: 45 },
];

/** Ultra's bigger sizes (same page, same date): in the plan table on /higgsfield-alternative and in the monthly range. */
export const HIGGSFIELD_ULTRA_SIZES: readonly HiggsfieldPlan[] = [
  { plan: "Ultra", price: "$150 the first month, then $250/mo; or $80/mo billed yearly ($960)", credits: 6000, monthly: 250, annual: 80 },
  { plan: "Ultra", price: "$225 the first month, then $375/mo; or $115/mo billed yearly ($1,380)", credits: 9000, monthly: 375, annual: 115 },
];

/** The Free plan, as the page's FAQ puts it: no monthly credits, selected models only, one generation at a time. */
export const HIGGSFIELD_FREE_PLAN = "a Free plan with no monthly credits, access to selected models only and one generation at a time";

/** Seedance 2.5 starts at this plan; Starter only has Seedance 2.0 Fast and 2.0 Mini (same page, same date). */
export const HIGGSFIELD_SEEDANCE_PLAN = "Plus";
export const HIGGSFIELD_SEEDANCE_NOTE = "Not on Starter (Seedance 2.0 Fast and 2.0 Mini only); all Seedance models from Plus";

export function higgsfieldPlan(name: string): HiggsfieldPlan | undefined {
  return HIGGSFIELD_PLANS.find((p) => p.plan === name);
}

/** "$19 to $375 a month": the monthly-billed range across the paid plans, Ultra's bigger sizes included. */
export function higgsfieldMonthlyRange(): string {
  const prices = [...HIGGSFIELD_PLANS, ...HIGGSFIELD_ULTRA_SIZES].map((p) => p.monthly);
  return `$${Math.min(...prices)} to $${Math.max(...prices)} a month`;
}
