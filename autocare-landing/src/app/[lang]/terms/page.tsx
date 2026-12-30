import { prepaid } from '@/i18n/prepaid';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PublicInfoPage } from '@/components/PublicInfoPage';
import { getDictionary, hasLocale } from '@/i18n';
import { publicInfo } from '@/i18n/publicInfo';
import { pageMetadata } from '@/lib/metadata';
import { contactPath, privacyPath, refundsPath, termsPath } from '@/lib/site';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = publicInfo[lang];
  return {
    ...pageMetadata(lang, termsPath, `${t.terms} · RiyaLog`, prepaid[lang].notice),
    robots: { index: false, follow: true },
  };
}

export default async function TermsPage({ params }: Props) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = publicInfo[lang];

  return (
    <PublicInfoPage lang={lang} localePath={termsPath} title={t.terms}>
      <p className="legal-draft">{prepaid[lang].notice}</p>
      {t.termsSections.map(([title, ...paragraphs]) => (
        <section key={title}>
          <h2>{title}</h2>
          {paragraphs.map(body => <p key={body}>{body}</p>)}
        </section>
      ))}
      <div className="public-links">
        <Link href={refundsPath(lang)}>{prepaid[lang].title}</Link>
        <Link href={privacyPath(lang)}>{getDictionary(lang).footer.privacy}</Link>
        <Link href={contactPath(lang)}>{t.contact}</Link>
      </div>
    </PublicInfoPage>
  );
}
