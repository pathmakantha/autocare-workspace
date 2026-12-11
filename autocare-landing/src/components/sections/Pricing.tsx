import type { Dict, Locale } from '@/i18n';
import { appLinks } from '@/lib/links';

export function Pricing({ t, lang }: { t: Dict; lang: Locale }) {
  const copy = t.pricing;
  const plans = [
    { name: copy.free, price: '0', summary: copy.freeSummary, features: copy.freeFeatures, action: copy.freeAction, href: appLinks.signUp(lang) },
    { name: 'RiyaLog Pro', price: '990', summary: copy.proSummary, features: copy.proFeatures, action: copy.proAction, href: appLinks.plan(lang), pro: true },
  ];

  return (
    <section id="plans" className="pricing" aria-labelledby="plans-title">
      <header className="pricing-intro">
        <h2 id="plans-title">{copy.title}</h2>
        <p>{copy.description}</p>
      </header>
      <div className="pricing-grid">
        {plans.map((plan) => (
          <article key={plan.name} className={plan.pro ? 'pricing-plan pricing-pro' : 'pricing-plan'}>
            <h3>{plan.name}</h3>
            <p className="pricing-amount"><span>LKR <strong>{plan.price}</strong></span><small>{copy.monthly}</small></p>
            <p className="pricing-summary">{plan.summary}</p>
            <ul className="pricing-features">
              {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
            </ul>
            <a className={plan.pro ? 'btn btn-light' : 'btn btn-solid'} href={plan.href}>{plan.action}</a>
          </article>
        ))}
      </div>
    </section>
  );
}
