import type { ReactNode } from 'react';
import Link from 'next/link';
import { getDictionary, type Locale } from '@/i18n';
import { getPrivacyText } from '@/i18n/privacy';
import { homePath } from '@/lib/site';
import { Footer } from './Footer';
import { Logo } from './Logo';

export function PublicInfoPage({ lang, localePath, title, children }: {
  lang: Locale;
  localePath: (locale: Locale) => string;
  title: string;
  children: ReactNode;
}) {
  const home = homePath(lang);

  return (
    <>
      <header className="legal-bar">
        <Link href={home} className="brand"><Logo size={28} /><span>RiyaLog</span></Link>
        <Link href={home} className="legal-back">{getPrivacyText(lang).back}</Link>
      </header>
      <main id="main" className="legal">
        <h1>{title}</h1>
        {children}
      </main>
      <Footer t={getDictionary(lang)} lang={lang} localePath={localePath} />
    </>
  );
}
