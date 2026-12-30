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
  return {
    ...pageMetadata(lang, refundsPath, `${prepaid[lang].title} · RiyaLog`, prepaid[lang].notice),
    robots: { index: false, follow: true },
  };
}

export default async function RefundsPage({ params }: Props) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = publicInfo[lang];

  return (
    <PublicInfoPage lang={lang} localePath={refundsPath} title={prepaid[lang].title}>
      <p className="legal-draft">{prepaid[lang].notice}</p>
      {prepaid[lang].sections.map(([title, body]) => (
        <section key={title}>
          <h2>{title}</h2>
          <p>{body}</p>
        </section>
      ))}
      <p><a href="mailto:support@riyalog.com">support@riyalog.com</a></p>
      <div className="public-links">
        <Link href={termsPath(lang)}>{t.terms}</Link>
        <Link href={privacyPath(lang)}>{getDictionary(lang).footer.privacy}</Link>
        <Link href={contactPath(lang)}>{t.contact}</Link>
      </div>
    </PublicInfoPage>
  );
}
