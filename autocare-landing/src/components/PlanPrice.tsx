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

export function PlanPrice({ plan, annual, featuredAnnual = false, copy }: {
  plan: 'free' | 'home' | 'homePlus';
  annual: boolean;
  featuredAnnual?: boolean;
  copy: { monthly: string; yearly: string; savingsAmount: string };
}) {
  const currency = useCurrency();
  const monthly = plan === 'free' ? 0 : PLAN_PRICES[currency][plan];
  const annualPrice = monthly * annualBilledMonths;
  const savings = fmt(copy.savingsAmount, { amount: `${currency} ${formatAmount(currency, monthly * (12 - annualBilledMonths))}` });
  if (annual && featuredAnnual && monthly > 0) return (
    <div className="pricing-cost pricing-cost-featured">
      <p className="pricing-amount pricing-amount-annual">
        <span>{currency} <strong>{formatAmount(currency, annualPrice)}</strong></span>
        <small>{copy.yearly}</small>
      </p>
      <p className="pricing-savings pricing-featured-savings">{savings}</p>
      <p className="pricing-monthly-alternative">{currency} {formatAmount(currency, monthly)} {copy.monthly}</p>
    </div>
  );
  return (
    <div className="pricing-cost">
      <p className="pricing-amount">
        <span>{currency} <strong>{monthly ? formatAmount(currency, monthly) : 0}</strong></span>
        <small>{copy.monthly}</small>
      </p>
      {annual && monthly > 0 && (
        <p className="pricing-annual">
          <strong>{currency} {formatAmount(currency, annualPrice)}</strong> {copy.yearly}
          <span className="pricing-savings">{savings}</span>
        </p>
      )}
    </div>
  );
}
