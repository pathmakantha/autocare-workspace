import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { FinalCta } from '@/components/sections/FinalCta';
import { Pricing } from '@/components/sections/Pricing';
import { getDictionary, hasLocale } from '@/i18n';
import { pageMetadata } from '@/lib/metadata';
import { pageLinks, plansPath } from '@/lib/site';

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
      <Header t={t} lang={lang} localeLinks={pageLinks(plansPath)} />
      <main id="main" className="public-page" tabIndex={-1}>
        <Pricing t={t} lang={lang} standalone />
        <FinalCta t={t} lang={lang} compact />
      </main>
      <Footer t={t} lang={lang} localePath={plansPath} />
    </>
  );
}
