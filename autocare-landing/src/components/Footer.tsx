import Link from 'next/link';
import { contactPath, homePath, legalPath, plansPath, privacyPath, termsPath } from '@/lib/site';
import { LOCALES, LOCALE_NAMES, type Dict, type Locale } from '@/i18n';
import { publicInfo } from '@/i18n/publicInfo';
import { appLinks } from '@/lib/links';
import { Logo } from './Logo';

export function Footer({ t, lang, localePath = homePath }: { t: Dict; lang: Locale; localePath?: (locale: Locale) => string }) {
  const home = homePath(lang);
  const info = publicInfo[lang];
  const shareUrl = encodeURIComponent(new URL(home, 'https://riyalog.com').href);
  const social = [
    { name: 'WhatsApp', href: `https://wa.me/?text=${shareUrl}` },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}` },
    { name: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}` },
  ];

  return (
    <footer className="footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link href={home} className="brand"><Logo size={32} /><span>RiyaLog</span></Link>
          <p>{t.footer.description}</p>
          <nav className="footer-social" aria-label={t.footer.share}>
            {social.map(({ name, href }) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`${t.footer.share} · ${name}`}>{name}</a>
            ))}
          </nav>
        </div>
        <nav className="footer-group" aria-label={t.footer.product}>
          <h2>{t.footer.product}</h2>
          <Link href={`${home}#features`}>{t.nav.features}</Link>
          <Link href={plansPath(lang)}>{t.pricing.label}</Link>
          <Link href={`${home}#vehicles`}>{t.nav.vehicles}</Link>
        </nav>
        <nav className="footer-group" aria-label={t.footer.resources}>
          <h2>{t.footer.resources}</h2>
          <Link href={`${home}#how`}>{t.nav.how}</Link>
          <Link href={`${home}#demo`}>{t.nav.demo}</Link>
          <Link href={contactPath(lang)}>{info.contact}</Link>
        </nav>
        <nav className="footer-group" aria-label={t.footer.account}>
          <h2>{t.footer.account}</h2>
          <a href={appLinks.signIn(lang)}>{t.nav.signIn}</a>
          <a href={appLinks.signUp(lang)}>{t.nav.start}</a>
        </nav>
        <nav className="footer-group" aria-label={info.legal}>
          <h2>{info.legal}</h2>
          <Link href={legalPath(lang)}>{info.legalCentre}</Link>
          <Link href={privacyPath(lang)}>{t.footer.privacy}</Link>
          {process.env.NEXT_PUBLIC_PLANS_PREVIEW === '1' && <Link href={termsPath(lang)}>{info.terms}</Link>}
        </nav>
      </div>
      <div className="footer-row">
        <span>© {new Date().getFullYear()} {t.footer.rights}. {t.footer.note}</span>
        <nav aria-label={t.nav.language} className="lang-switch">
          {LOCALES.map((l) => (
            <Link key={l} href={localePath(l)} lang={l} aria-current={l === lang ? 'true' : undefined} className={l === lang ? 'is-on' : undefined}>
              {LOCALE_NAMES[l]}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
