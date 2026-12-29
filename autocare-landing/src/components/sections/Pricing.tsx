import { PlanCards } from '@/components/PlanCards';
import type { Dict, Locale } from '@/i18n';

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

  return (
    <section id="plans" className={standalone ? 'pricing pricing-standalone' : 'pricing'} aria-labelledby="plans-title">
      <header className="pricing-intro">
        <Heading id="plans-title">{standalone ? copy.pageTitle : copy.title}</Heading>
        {!preview && <p>{copy.description}</p>}
      </header>
      <PlanCards copy={copy} signIn={t.nav.signIn} lang={lang} preview={preview} onSale={onSale} />
      {preview && <article className="pricing-plan pricing-business">
        <span className="pricing-business-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 43h40M15 43V11h18v32M20 11V5h8v6M15 21H7v22M33 21h8v22M21 43v-7h6v7M21 18h.01M27 18h.01M21 24h.01M27 24h.01M21 30h.01M27 30h.01M11 28h.01M11 34h.01M37 28h.01M37 34h.01" />
          </svg>
        </span>
        <div className="pricing-business-copy">
          <h3>RiyaLog Business</h3>
          <p className="pricing-summary">{copy.businessSummary}</p>
        </div>
        <a href={enquiryLink ?? `/${lang}/contact`} className="btn pricing-outline">{copy.requestQuote} <span aria-hidden="true">→</span></a>
      </article>}
    </section>
  );
}
