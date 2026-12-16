import { prepaid } from '@/i18n/prepaid';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PublicInfoPage } from '@/components/PublicInfoPage';
import { getDictionary, hasLocale } from '@/i18n';
import { publicInfo } from '@/i18n/publicInfo';
import { APP_URL } from '@/lib/media';
import { pageMetadata } from '@/lib/metadata';
import { contactPath, legalPath, privacyPath, refundsPath, termsPath } from '@/lib/site';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = publicInfo[lang];
  return pageMetadata(lang, legalPath, `${t.legalCentre} · RiyaLog`, t.legalIntro);
}

export default async function LegalPage({ params }: Props) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = publicInfo[lang];

  return (
    <PublicInfoPage lang={lang} localePath={legalPath} title={t.legalCentre}>
      <p>{t.legalIntro}</p>
      <div className="public-links">
        <Link href={privacyPath(lang)}>{getDictionary(lang).footer.privacy}</Link>
        {process.env.NEXT_PUBLIC_TERMS_PREVIEW === '1' && <Link href={termsPath(lang)}>{t.terms}</Link>}
        {process.env.NEXT_PUBLIC_TERMS_PREVIEW === '1' && <Link href={refundsPath(lang)}>{prepaid[lang].title}</Link>}
        <a href={`${APP_URL}/profile/privacy?lang=${lang}`}>{t.accountPrivacy}</a>
        <Link href={contactPath(lang)}>{t.contact}</Link>
      </div>
    </PublicInfoPage>
  );
}
