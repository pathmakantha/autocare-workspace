import { fmt, type Dict, type Locale } from '@/i18n';
import { appLinks } from '@/lib/links';

const priceFormat = new Intl.NumberFormat('en-LK');
const annualBilledMonths = 10;
const preview = process.env.NEXT_PUBLIC_PLANS_PREVIEW === '1';
/** Set once checkout is live in the app; until then paid plans are shown as upcoming. */
const onSale = process.env.NEXT_PUBLIC_CHECKOUT_ENABLED === '1';
const enquiryEmail = process.env.RIYALOG_BUSINESS_EMAIL?.trim();
const enquiryLink = enquiryEmail && /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(enquiryEmail)
  ? `mailto:${enquiryEmail}?subject=${encodeURIComponent('RiyaLog Business enquiry')}`
  : null;

export function Pricing({ t, lang, standalone = false }: { t: Dict; lang: Locale; standalone?: boolean }) {
  const copy = t.pricing;
  const Heading = standalone ? 'h1' : 'h2';
  const plans = [
    { name: copy.free, monthly: 0, summary: copy.freeSummary, features: copy.freeFeatures },
    { name: 'RiyaLog Home', monthly: 390, summary: copy.proSummary, included: copy.includesFree, features: copy.proFeatures, featured: true },
    { name: 'RiyaLog Home Plus', monthly: 990, summary: copy.homePlusSummary, included: copy.includesHome, features: [copy.homePlusLimit, ...copy.proFeatures.slice(1)] },
  ].slice(0, preview ? 3 : 2);

  return (
    <section id="plans" className="pricing" aria-labelledby="plans-title">
      <header className="pricing-intro">
        <Heading id="plans-title">{standalone ? copy.pageTitle : copy.title}</Heading>
        <p>{preview ? copy.annualSavings : copy.description}</p>
      </header>
      <div className={preview ? "pricing-grid" : "pricing-grid pricing-grid-current"}>
        {plans.map((plan) => (
          <article key={plan.name} className={plan.featured ? 'pricing-plan pricing-pro' : 'pricing-plan'}>
            <header className="pricing-plan-heading">
              <h3>{plan.name}</h3>
              <p className="pricing-summary">{plan.summary}</p>
            </header>
            <div className="pricing-cost">
              <p className="pricing-amount">
                <span>LKR <strong>{plan.monthly}</strong></span>
                <small>{copy.monthly}</small>
              </p>
              {preview && plan.monthly > 0 && (
                <p className="pricing-annual">
                  <strong>LKR {priceFormat.format(plan.monthly * annualBilledMonths)}</strong> {copy.yearly}
                  <span className="pricing-savings">{fmt(copy.savingsAmount, { amount: `LKR ${priceFormat.format(plan.monthly * (12 - annualBilledMonths))}` })}</span>
                </p>
              )}
            </div>
            <ul className="pricing-features" role="list">
              {plan.included && (
                <li>
                  <span className="pricing-check" aria-hidden="true">✓</span>
                  <strong>{plan.included}</strong>
                </li>
              )}
              {plan.features.map((feature) => (
                <li key={feature}>
                  <span className="pricing-check" aria-hidden="true">✓</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <footer className="pricing-plan-footer">
              {plan.monthly === 0 ? (
                <>
                  <p className="pricing-free-email">{copy.proEmailNote}</p>
                  <a className="btn btn-solid" href={appLinks.signUp(lang)}>{copy.freeAction}</a>
                </>
              ) : (
                onSale ? <a className={plan.featured ? 'btn btn-light' : 'btn btn-solid'} href={appLinks.plan(lang)}>{copy.choosePlan}</a>
                : preview ? <p className="pricing-status">{copy.upcomingPricing}</p> : <a className="btn btn-light" href={appLinks.plan(lang)}>{t.nav.signIn}</a>
              )}
            </footer>
          </article>
        ))}
      </div>
      {preview && <article className="pricing-plan pricing-business">
        <div>
          <h3>RiyaLog Business</h3>
          <p className="pricing-summary">{copy.businessSummary}</p>
        </div>
        <div>
          <p className="pricing-quote">{copy.businessQuote}</p>
          {enquiryLink && <a href={enquiryLink} className="btn btn-solid">{copy.requestQuote}</a>}
        </div>
      </article>}
    </section>
  );
}
