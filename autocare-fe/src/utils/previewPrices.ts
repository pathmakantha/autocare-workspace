/** Display-only prices while the production payment API and checkout are unreleased. */
export const PREVIEW_MONTHLY = {
  LKR: { home: 590, homePlus: 1290 },
  USD: { home: 2.99, homePlus: 5.99 },
} as const;

export type PreviewCurrency = keyof typeof PREVIEW_MONTHLY;
export const ANNUAL_BILLED_MONTHS = 10;

export function previewPrices(currency: PreviewCurrency) {
  return {
    currency,
    plans: (['home', 'homePlus'] as const).flatMap((plan) => {
      const month = PREVIEW_MONTHLY[currency][plan];
      return [{ plan, period: 'month' as const, amount: month },
        { plan, period: 'year' as const, amount: Number((month * ANNUAL_BILLED_MONTHS).toFixed(2)) }];
    }),
  };
}

export function previewCurrency(): PreviewCurrency {
  return Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Colombo' ? 'LKR' : 'USD';
}
