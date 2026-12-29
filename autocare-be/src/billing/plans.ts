import type { Request } from 'express';

/**
 * The paid RiyaLog plans: LKR in Sri Lanka, USD everywhere else. This is the only place the
 * API defines a price. The app reads prices from the API, tests/plan-prices.test.mjs compares
 * the website, and scripts/create-dodo-products.mjs creates the Dodo products from it.
 */
export const PLAN_PRICES = {
  LKR: { home: { month: 590, year: 5900 }, homePlus: { month: 1290, year: 12900 } },
  USD: { home: { month: 2.99, year: 29.9 }, homePlus: { month: 5.99, year: 59.9 } },
} as const;
export const LOCAL_COUNTRY = 'LK';

export type PlanCurrency = keyof typeof PLAN_PRICES;
export type PaidPlan = keyof (typeof PLAN_PRICES)['LKR'];
export type BillingPeriod = keyof (typeof PLAN_PRICES)['LKR']['home'];
export const PAID_PLANS: readonly PaidPlan[] = ['home', 'homePlus'];
export const BILLING_PERIODS: readonly BillingPeriod[] = ['month', 'year'];

export const planPrice = (currency: PlanCurrency, plan: PaidPlan, period: BillingPeriod): number => PLAN_PRICES[currency][plan][period];
/** In cents, which is how Dodo states prices in both currencies. */
export const minorUnits = (amount: number) => Math.round(amount * 100);

/**
 * The buyer's country, from the address of the connection. Vercel sets this header itself and
 * replaces any value a client sends. Null when unknown; local development counts as Sri Lanka.
 */
export function buyerCountry(req: Request) {
  const country = req.get('x-vercel-ip-country')?.toUpperCase() ?? (process.env.VERCEL ? '' : LOCAL_COUNTRY);
  return /^[A-Z]{2}$/.test(country) && country !== 'XX' ? country : null;
}

export const currencyFor = (country: string | null): PlanCurrency => (country === LOCAL_COUNTRY ? 'LKR' : 'USD');

/** What renewing subscriptions bring in per month. Yearly plans are averaged. The provider's own amount (in cents) wins over today's price. */
export function monthlyRevenue(groups: { plan: string; period: string; currency: string; count: number; recurringAmount?: number | null }[], currency: PlanCurrency) {
  const total = groups.filter((group) => group.currency === currency).reduce((sum, group) => {
    const prices = PLAN_PRICES[currency][group.plan === 'homePlus' ? 'homePlus' : 'home'];
    const price = group.recurringAmount != null ? group.recurringAmount / 100 : group.period === 'year' ? prices.year : prices.month;
    return sum + group.count * (group.period === 'year' ? price / 12 : price);
  }, 0);
  return Math.round(total * 100) / 100;
}
