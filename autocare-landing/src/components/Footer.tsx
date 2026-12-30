import { prepaid } from '@/i18n/prepaid';
import Link from 'next/link';
import { SITE_ORIGIN, contactPath, homePath, legalPath, plansPath, privacyPath, refundsPath, termsPath } from '@/lib/site';
import { LOCALES, LOCALE_NAMES, type Dict, type Locale } from '@/i18n';
import { publicInfo } from '@/i18n/publicInfo';
import { appLinks } from '@/lib/links';
import { Logo } from './Logo';

export function Footer({ t, lang, localePath = homePath }: { t: Dict; lang: Locale; localePath?: (locale: Locale) => string }) {
  const home = homePath(lang);
  const info = publicInfo[lang];
  const shareUrl = encodeURIComponent(new URL(home, 'https://riyalog.com').href);
  const social = [
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`,
      icon: <path d="M14 22v-9h3l.5-3.5H14V7.3c0-1.1.3-1.8 1.9-1.8H18V2.2c-.4-.1-1.6-.2-3-.2-3.1 0-5.2 1.9-5.2 5.3v2.2H6.5V13h3.3v9Z" />,
    },
    {
      name: 'Instagram',
      href: 'https://www.instagram.com/direct/inbox/',
      icon: <>
        <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="12" cy="12" r="4.25" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="17.5" cy="6.5" r="1.2" />
      </>,
    },
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${shareUrl}`,
      icon: <path d="M3 8.5h4V21H3zM5 2a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 5 2Zm5 6.5h3.8v1.7a4.2 4.2 0 0 1 3.8-2c4 0 4.4 2.6 4.4 5.9V21h-4v-6.2c0-1.5 0-3.3-2-3.3s-2.1 1.6-2.1 3.2V21H10Z" />,
    },
  ];

  return (
    <footer className="footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link href={home} className="brand"><Logo size={32} /><span>RiyaLog</span></Link>
          <p>{t.footer.description}</p>
          {SITE_ORIGIN.hostname === 'stag.riyalog.com' && (
            <nav className="footer-social" aria-label={t.footer.share}>
              {social.map(({ name, href, icon }) => (
                <a key={name} href={href} target="_blank" rel="noopener noreferrer"
                  aria-label={name === 'Instagram' ? 'Instagram Direct' : `${t.footer.share} · ${name}`} title={name}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{icon}</svg>
                </a>
              ))}
            </nav>
          )}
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
          <Link href={`${home}#install`}>{t.install.link}</Link>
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
          {process.env.NEXT_PUBLIC_TERMS_PREVIEW === '1' && <Link href={termsPath(lang)}>{info.terms}</Link>}
          {process.env.NEXT_PUBLIC_TERMS_PREVIEW === '1' && <Link href={refundsPath(lang)}>{prepaid[lang].title}</Link>}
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
