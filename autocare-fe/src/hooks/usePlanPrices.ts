import { useCallback, useEffect, useState } from 'react';
import apiClient from '@/api/client';
import type { BillingPeriod, PaidPlan, PlanOffer } from '@/hooks/useDodoBilling';
import { useBillingCopy } from '@/i18n/billing';

/** "LKR 590 per month" or "USD 2.99 per month". */
export function usePriceLabel() {
  const { perMonth, perYear } = useBillingCopy();
  return useCallback((currency: string, amount: number, period: BillingPeriod) => {
    const digits = currency === 'LKR' ? 0 : 2;
    const value = new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount);
    return `${currency} ${value} ${period === 'year' ? perYear : perMonth}`;
  }, [perMonth, perYear]);
}

/** "LKR 590 per month · LKR 5,900 per year", for plans that are not on sale yet. The API picks the currency by country. */
export function usePlanPriceOffers(enabled: boolean) {
  const [prices, setPrices] = useState<{ currency: string; plans: PlanOffer[] } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    apiClient.get('/billing/prices').then(({ data }) => { if (active) setPrices(data); })
      .catch(() => { /* No price is better than one in the wrong currency. */ });
    return () => { active = false; };
  }, [enabled]);
  return enabled ? prices : null;
}

export function usePlanPrices(enabled: boolean): Partial<Record<PaidPlan, string>> {
  const label = usePriceLabel();
  const prices = usePlanPriceOffers(enabled);
  if (!prices) return {};
  const labels = (plan: PaidPlan) => prices.plans.filter((p) => p.plan === plan)
    .map((p) => label(prices.currency, p.amount, p.period)).join(' · ');
  return { home: labels('home'), homePlus: labels('homePlus') };
}
