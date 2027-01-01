import { useCallback, useEffect, useState } from 'react';
import apiClient from '@/api/client';
import type { BillingPeriod, PaidPlan, PlanOffer } from '@/hooks/useDodoBilling';
import { useBillingCopy } from '@/i18n/billing';
import { previewCurrency, previewPrices } from '@/utils/previewPrices';

/** "LKR 5,900" or "USD 29.90". */
export function formatPrice(currency: string, amount: number) {
  const digits = currency === 'LKR' ? 0 : 2;
  return `${currency} ${new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount)}`;
}

/** "LKR 590 per month" or "USD 2.99 per month". */
export function usePriceLabel() {
  const { perMonth, perYear } = useBillingCopy();
  return useCallback((currency: string, amount: number, period: BillingPeriod) =>
    `${formatPrice(currency, amount)} ${period === 'year' ? perYear : perMonth}`, [perMonth, perYear]);
}

export type PlanPrices = { currency: string; plans: PlanOffer[] };

/** The plan's price for this billing period, or for the only period it is offered in. */
export function planOffer(prices: PlanPrices | null, plan: PaidPlan, period: BillingPeriod) {
  const offers = prices?.plans.filter((offer) => offer.plan === plan) ?? [];
  return offers.find((offer) => offer.period === period) ?? offers[0];
}

/** What a year costs less than twelve monthly payments, or 0 when both prices are not known. */
export function yearlySaving(prices: PlanPrices | null, plan: PaidPlan) {
  const month = prices?.plans.find((offer) => offer.plan === plan && offer.period === 'month');
  const year = prices?.plans.find((offer) => offer.plan === plan && offer.period === 'year');
  return month && year ? Math.max(0, month.amount * 12 - year.amount) : 0;
}

/** Prices for showing plans, on sale or not. The API picks the currency by country. */
export function usePlanPrices(enabled: boolean): PlanPrices | null {
  const [prices, setPrices] = useState<PlanPrices | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    // With checkout off this is a preview only. The production API has no Dodo prices.
    setPrices(previewPrices(previewCurrency()));
    if (process.env.EXPO_PUBLIC_CHECKOUT_ENABLED === '1') {
      apiClient.get<PlanPrices>('/billing/prices').then(({ data }) => { if (active) setPrices(data); })
        .catch(() => { /* Keep the clearly marked preview if the API is unavailable. */ });
    }
    return () => { active = false; };
  }, [enabled]);
  return prices;
}
