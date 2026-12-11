import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer } from '@/components/Footer';
import { Logo } from '@/components/Logo';
import { Pricing } from '@/components/sections/Pricing';
import { getDictionary, hasLocale } from '@/i18n';
import { getPrivacyText } from '@/i18n/privacy';
import { pageMetadata } from '@/lib/metadata';
import { homePath, plansPath } from '@/lib/site';

type PlansPageProps = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: PlansPageProps): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { pageTitle, pageDescription } = getDictionary(lang).pricing;
  return pageMetadata(lang, plansPath, `${pageTitle} · RiyaLog`, pageDescription);
}

export default async function PlansPage({ params }: PlansPageProps) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);

  return (
    <>
      <header className="legal-bar">
        <Link href={homePath(lang)} className="brand"><Logo size={28} /><span>RiyaLog</span></Link>
        <Link href={homePath(lang)} className="legal-back">{getPrivacyText(lang).back}</Link>
      </header>
      <main id="main">
        <Pricing t={t} lang={lang} standalone />
      </main>
      <Footer t={t} lang={lang} localePath={plansPath} />
    </>
  );
}
