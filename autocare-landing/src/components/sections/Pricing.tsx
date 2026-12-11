import { fmt, type Dict, type Locale } from '@/i18n';
import { appLinks } from '@/lib/links';

const priceFormat = new Intl.NumberFormat('en-LK');
const annualBilledMonths = 10;

export function Pricing({ t, lang }: { t: Dict; lang: Locale }) {
  const copy = t.pricing;
  const plans = [
    { name: copy.free, monthly: 0, summary: copy.freeSummary, features: copy.freeFeatures },
    { name: 'RiyaLog Home', monthly: 390, summary: copy.proSummary, features: copy.proFeatures, featured: true },
    { name: 'RiyaLog Business', monthly: 990, summary: copy.businessSummary },
  ];

  return (
    <section id="plans" className="pricing" aria-labelledby="plans-title">
      <header className="pricing-intro">
        <h2 id="plans-title">{copy.title}</h2>
        <p>{copy.annualSavings}</p>
      </header>
      <div className="pricing-grid">
        {plans.map((plan) => (
          <article key={plan.name} className={plan.featured ? 'pricing-plan pricing-pro' : 'pricing-plan'}>
            <h3>{plan.name}</h3>
            <p className="pricing-amount"><span>LKR <strong>{plan.monthly}</strong></span><small>{copy.monthly}</small></p>
            {plan.monthly > 0 && (
              <p className="pricing-annual">
                <strong>LKR {priceFormat.format(plan.monthly * annualBilledMonths)}</strong> {copy.yearly}
                <span className="pricing-savings">{fmt(copy.savingsAmount, { amount: `LKR ${priceFormat.format(plan.monthly * (12 - annualBilledMonths))}` })}</span>
              </p>
            )}
            <p className="pricing-summary">{plan.summary}</p>
            {plan.features && (
              <ul className="pricing-features">
                {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
            )}
            {plan.monthly === 0 ? (
              <>
                <p className="pricing-free-email">{copy.proEmailNote}</p>
                <a className="btn btn-solid" href={appLinks.signUp(lang)}>{copy.freeAction}</a>
              </>
            ) : (
              <p className="pricing-status">{plan.featured ? copy.upcomingPricing : copy.comingSoon}</p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
