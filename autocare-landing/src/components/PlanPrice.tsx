'use client';

import { useEffect, useState } from 'react';
import { fmt } from '@/i18n/fmt';
import { annualBilledMonths, formatAmount, PLAN_PRICES, type PlanCurrency } from '@/lib/planPrices';

const endpoint = `${process.env.NEXT_PUBLIC_CONTACT_API_URL || 'https://autocare-be.vercel.app/api'}/billing/prices`;
let request: Promise<PlanCurrency | null> | undefined;

/** The API decides by country, the same way as at checkout. One request serves every plan card. */
function currencyFromApi() {
  return request ??= fetch(endpoint)
    .then(async (response) => (response.ok ? ((await response.json()) as { currency?: string }).currency : undefined))
    .then((currency) => (currency === 'LKR' || currency === 'USD' ? currency : null), () => null);
}

/** Pages are prerendered in LKR and switch to USD for visitors outside Sri Lanka. */
function useCurrency() {
  const [currency, setCurrency] = useState<PlanCurrency>('LKR');
  useEffect(() => {
    let active = true;
    // Shown until the API answers, and kept if it cannot be reached.
    void Promise.resolve().then(() => {
      if (active) setCurrency(Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Colombo' ? 'LKR' : 'USD');
      return currencyFromApi();
    }).then((known) => { if (active && known) setCurrency(known); });
    return () => { active = false; };
  }, []);
  return currency;
}

export type BillingPeriod = 'month' | 'year';

/** Both prices are in the page; the one for the other billing period is hidden. */
export function PlanPrice({ plan, period, copy }: {
  plan: 'free' | 'home' | 'homePlus';
  period: BillingPeriod;
  copy: { perMonth: string; perYear: string; savingsAmount: string; freeForever: string };
}) {
  const currency = useCurrency();
  const monthly = plan === 'free' ? 0 : PLAN_PRICES[currency][plan];
  const price = (amount: number, unit: string) => (
    <p className="pricing-amount">
      <strong>{currency} {amount ? formatAmount(currency, amount) : 0}</strong> <small>/ {unit}</small>
    </p>
  );
  const savings = fmt(copy.savingsAmount, { amount: `${currency} ${formatAmount(currency, monthly * (12 - annualBilledMonths))}` });
  return (
    <div className="pricing-cost">
      <div hidden={period !== 'month'}>
        {price(monthly, copy.perMonth)}
        {plan === 'free' && <p className="pricing-forever">{copy.freeForever}</p>}
      </div>
      <div hidden={period !== 'year'}>
        {price(monthly * annualBilledMonths, copy.perYear)}
        {plan === 'free' ? <p className="pricing-forever">{copy.freeForever}</p> : <p className="pricing-savings">{savings}</p>}
      </div>
    </div>
  );
}
