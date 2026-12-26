/**
 * The paid RiyaLog plans. This is the only place the API defines a price; the app reads
 * checkout prices from the API, and tests/plan-prices.test.mjs fails if the website or
 * the app's plan copy says something else.
 */
export const PLAN_CURRENCY = 'LKR';
export const PLAN_PRICES = {
  home: { month: 390, year: 3900 },
  homePlus: { month: 990, year: 9900 },
} as const;

export type PaidPlan = keyof typeof PLAN_PRICES;
export type BillingPeriod = keyof (typeof PLAN_PRICES)[PaidPlan];

export function isPaidPlan(value: string): value is PaidPlan {
  return value === 'home' || value === 'homePlus';
}

/** What a renewing subscription brings in per month, in LKR. Yearly plans are averaged. */
export function monthlyValue(plan: string, period: string) {
  const prices = PLAN_PRICES[isPaidPlan(plan) ? plan : 'home'];
  return period === 'year' ? prices.year / 12 : prices.month;
}
