/** Monthly prices, kept equal to autocare-be/src/billing/plans.ts by its tests/plan-prices.test.mjs. */
export const PLAN_PRICES = {
  LKR: { home: 590, homePlus: 1290 },
  USD: { home: 2.99, homePlus: 5.99 },
} as const;
export type PlanCurrency = keyof typeof PLAN_PRICES;

/** A yearly subscription costs this many monthly payments. */
export const annualBilledMonths = 10;

const formats = {
  LKR: new Intl.NumberFormat('en-LK'),
  USD: new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};
export const formatAmount = (currency: PlanCurrency, amount: number) => formats[currency].format(amount);
