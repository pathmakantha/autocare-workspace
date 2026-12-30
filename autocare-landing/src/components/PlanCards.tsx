'use client';

import Image from 'next/image';
import { useState } from 'react';
import { PlanPrice, type BillingPeriod } from '@/components/PlanPrice';
import type { Dict, Locale } from '@/i18n';
import { fmt } from '@/i18n/fmt';
import { appLinks } from '@/lib/links';

type PlanId = 'free' | 'home' | 'homePlus';
/** Back to front. The same illustrations the app uses, facing the same way. */
const ART: Record<PlanId, string[]> = {
  free: ['silver-hatchback'],
  home: ['white-suv', 'blue-hatchback'],
  homePlus: ['white-van', 'white-suv', 'blue-sedan'],
};
const PERIODS: BillingPeriod[] = ['month', 'year'];

export function PlanCards({ copy, signIn, lang, preview, onSale }: {
  copy: Dict['pricing']; signIn: string; lang: Locale; preview: boolean; onSale: boolean;
}) {
  const [selected, setPeriod] = useState<BillingPeriod>('month');
  const period = preview ? selected : 'month';
  const plans = [
    { id: 'free' as const, name: copy.free, short: copy.free, limit: copy.freeLimit, features: copy.freeFeatures },
    { id: 'home' as const, name: 'RiyaLog Home', short: 'Home', limit: copy.homeLimit, features: copy.homeFeatures },
    { id: 'homePlus' as const, name: 'RiyaLog Home Plus', short: 'Home Plus', limit: copy.homePlusLimit, features: copy.homePlusFeatures },
  ].slice(0, preview ? 3 : 2);

  return (
    <>
      {preview && (
        <div className="pricing-switch-row">
          <fieldset className="pricing-switch">
            <legend className="sr-only">{copy.billingPeriod}</legend>
            {PERIODS.map((value) => (
              <label key={value}>
                <input type="radio" name="billing-period" value={value} checked={period === value} onChange={() => setPeriod(value)} />
                <span>{value === 'year' ? copy.yearlyOption : copy.monthlyOption}</span>
              </label>
            ))}
          </fieldset>
          <p className="pricing-note">
            <svg viewBox="0 0 64 28" width="56" height="24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M60 14C44 26 22 25 5 11M5 11l3 11M5 11l12 1" />
            </svg>
            <span>{copy.monthsFree}</span>
          </p>
        </div>
      )}
      <div className={preview ? 'pricing-grid' : 'pricing-grid pricing-grid-current'}>
        {plans.map((plan) => {
          const featured = plan.id === 'home';
          return (
            <article key={plan.id} className={featured ? 'pricing-plan pricing-pro' : 'pricing-plan'}>
              {featured && preview && (
                <span className="pricing-popular">
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M10 0c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10Z" /></svg>
                  {copy.popular}
                </span>
              )}
              <div className={`pricing-art pricing-art-${ART[plan.id].length}`} aria-hidden="true">
                {ART[plan.id].map((name) => <Image key={name} src={`/img/plans/${name}.webp`} width={520} height={312} alt="" draggable={false} />)}
              </div>
              <header className="pricing-plan-heading">
                <h3>{plan.name}</h3>
                <p className="pricing-summary">{plan.limit}</p>
              </header>
              <PlanPrice plan={plan.id} period={period} copy={copy} />
              <div className="pricing-plan-action">
                {plan.id === 'free' ? (
                  <a className="btn pricing-outline" href={appLinks.signUp(lang)}>{copy.freeAction}</a>
                ) : onSale ? (
                  <a className={featured ? 'btn btn-solid' : 'btn pricing-outline'} href={appLinks.plan(lang)}>
                    {fmt(period === 'year' ? copy.chooseYearly : copy.chooseMonthly, { plan: plan.short })}
                    {featured && <span aria-hidden="true">→</span>}
                  </a>
                ) : preview ? <p className="pricing-status">{copy.upcomingPricing}</p>
                  : <a className="btn btn-solid" href={appLinks.plan(lang)}>{signIn}</a>}
              </div>
              <ul className="pricing-features" role="list">
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <svg className="pricing-check" viewBox="0 0 20 16" width="18" height="15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m2 8 5.5 6L18 2" /></svg>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </>
  );
}
