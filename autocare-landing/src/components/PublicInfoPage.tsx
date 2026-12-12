import type { ReactNode } from 'react';
import { getDictionary, type Locale } from '@/i18n';
import { pageLinks } from '@/lib/site';
import { Footer } from './Footer';
import { Header } from './Header';
import { FinalCta } from './sections/FinalCta';

export function PublicInfoPage({ lang, localePath, title, children, wide = false }: {
  lang: Locale;
  localePath: (locale: Locale) => string;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const t = getDictionary(lang);

  return (
    <>
      <Header t={t} lang={lang} localeLinks={pageLinks(localePath)} />
      <main id="main" className="public-page" tabIndex={-1}>
        <div className={wide ? "legal contact-page" : "legal"}>
          <h1>{title}</h1>
          {children}
        </div>
        <FinalCta t={t} lang={lang} compact />
      </main>
      <Footer t={t} lang={lang} localePath={localePath} />
    </>
  );
}
