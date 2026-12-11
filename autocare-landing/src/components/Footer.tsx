import Link from 'next/link';
import { homePath } from '@/lib/site';
import { LOCALES, LOCALE_NAMES, type Dict, type Locale } from '@/i18n';
import { appLinks } from '@/lib/links';
import { Logo } from './Logo';

export function Footer({ t, lang }: { t: Dict; lang: Locale }) {
  return (
    <footer className="footer">
      <div className="footer-row">
        <span className="brand">
          <Logo size={28} />
          <span>RiyaLog</span>
        </span>
        <nav aria-label={t.nav.language} className="lang-switch">
          {LOCALES.map((l) => (
            <Link key={l} href={homePath(l)} lang={l} aria-current={l === lang ? 'true' : undefined} className={l === lang ? 'is-on' : undefined}>
              {LOCALE_NAMES[l]}
            </Link>
          ))}
        </nav>
      </div>
      <div className="footer-row muted small">
        <span>
          © {new Date().getFullYear()} {t.footer.rights}. {t.footer.note}
        </span>
        <span className="footer-links">
          <Link href={`${homePath(lang)}#plans`}>{t.pricing.label}</Link>
          <Link href={`/${lang}/privacy`}>{t.footer.privacy}</Link>
          <a href={appLinks.signIn(lang)}>{t.nav.signIn}</a>
          <a href={appLinks.signUp(lang)}>{t.nav.start}</a>
        </span>
      </div>
    </footer>
  );
}
