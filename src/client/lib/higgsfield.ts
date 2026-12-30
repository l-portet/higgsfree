/**
 * Higgsfield's US plans, from higgsfield.ai/pricing (its `pricing.md`, "Last updated: 2026-12-30"), read 30 December
 * 2026. The yearly price of Ultra's 9,000-credit size is $115/mo ($1,380), as on 14, 18 and 25 December; it was $119 ($1,428)
 * on 16, 23 and 28 December. Every other price and all credits are as on 25 December. Unlimited and free generations now also work through
 * Higgsfield's MCP (/higgsfield-alternative and /pay-per-clip say so). The rendered page can show another region's plans (a
 * different Starter): pricing.md is the US record. Higgsfield reprices often (6, 10, 12, 14, 16, 18, 23, 25, 28 and 30 December):
 * re-read the page before changing anything here. Shown on /higgsfield-alternative and in the welcome dialog; the home page's
 * "Is Higgsfield free?" answer uses the Free plan and Starter (a change to either also changes that page's text).
 */
export const HIGGSFIELD_SOURCE_DATE = "30 December 2026";

/**
 * Higgsfield's Terms of Use ("Last updated: December 16, 2026"), read 30 December 2026: the cancelling
 * and refund section of /higgsfield-alternative paraphrases its sections 9.3 (refunds), 9.4 and 9.6 (subscription and
 * add-on credits), 10.1 and 10.2 (renewal and the yearly reminder), 10.3 and 10.4 (cancelling and its effect). Each
 * still says what that section paraphrases.
 */
export const HIGGSFIELD_TERMS_URL = "https://higgsfield.ai/terms-of-use-agreement";
export const HIGGSFIELD_TERMS_DATE = "16 December 2026";

/**
 * Higgsfield's help page on its API for developers ("Updated Dec 26, 2026"), read on the date below: a product apart from
 * the plans, on its own Higgsfield API key and a prepaid balance in US dollars; plan credits don't apply to it. Neither that
 * page, Higgsfield's API docs (docs.higgsfield.ai) nor pricing.md mentions OpenRouter. Used on /openrouter.
 */
export const HIGGSFIELD_API_URL = "https://higgsfield.ai/creator-hub/help-center/integrations/what-is-the-higgsfield-api";
export const HIGGSFIELD_API_DATE = "26 December 2026";

/**
 * How that API is billed, from the same help page (still "Updated Dec 26, 2026") and docs.higgsfield.ai's "Billing and
 * retention", re-read on the date below: pay-as-you-go, no plan needed, each model at a listed rate, funds expire one year
 * after they are added, plan credits and Unlimited don't apply. Neither describes free credits or a trial (which is not
 * proof there are none). "Open Higgsfield" is the name of the API's console, open.higgsfield.ai. Used on
 * /higgsfield-alternative; a date of its own so that re-reading it doesn't change /openrouter.
 */
export const HIGGSFIELD_API_BILLING_DATE = "29 December 2026";
/** USD: the smallest top-up of the API's balance. */
export const HIGGSFIELD_API_MIN_TOP_UP = 5;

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
