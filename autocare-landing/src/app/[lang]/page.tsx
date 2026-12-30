import type { Metadata } from 'next';
import { homePath, SITE_NAME, siteUrl } from '@/lib/site';
import { pageMetadata } from '@/lib/metadata';
import { notFound } from 'next/navigation';
import { getDictionary, hasLocale } from '@/i18n';
import { Header } from '@/components/Header';
import { Hero } from '@/components/sections/Hero';
import { Story } from '@/components/sections/Story';
import { Demo } from '@/components/sections/Demo';
import { Gallery } from '@/components/sections/Gallery';
import { Features } from '@/components/sections/Features';
import { Pricing } from '@/components/sections/Pricing';
import { FinalCta } from '@/components/sections/FinalCta';
import { Footer } from '@/components/Footer';
import { HomeScreenGuide } from '@/components/sections/HomeScreenGuide';

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { title, description } = getDictionary(lang).meta;
  const page = pageMetadata(lang, homePath, title, description);
  if (lang === 'en') {
    // Keep the public Search Console verification tag on the production homepage.
    page.verification = { google: process.env.GOOGLE_SITE_VERIFICATION || 'eARTZqDMnbqRF6OS7Iy-TKRM5f3dGuvyBfsh_sO6A34' };
  }
  return page;
}

export default async function Page({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': siteUrl('/#website'),
        name: SITE_NAME,
        url: siteUrl('/'),
        inLanguage: ['en', 'si', 'ta'],
        publisher: { '@id': siteUrl('/#organization') },
      },
      {
        '@type': 'Organization',
        '@id': siteUrl('/#organization'),
        name: SITE_NAME,
        url: siteUrl('/'),
        logo: siteUrl('/brand/riyalog-icon.png'),
      },
      {
        '@type': 'WebApplication',
        '@id': siteUrl('/#app'),
        name: SITE_NAME,
        url: siteUrl('/app'),
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web',
        description: t.meta.description,
        inLanguage: ['en', 'si', 'ta'],
        image: siteUrl('/brand/share.png'),
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, '\\u003c') }} />
      <Header t={t} lang={lang} />
      <main id="main" tabIndex={-1}>
        <Hero t={t} lang={lang} />
        <Story t={t} lang={lang} />
        <Demo t={t} />
        <Gallery t={t} />
        <Features t={t} lang={lang} />
        <Pricing t={t} lang={lang} />
        <HomeScreenGuide t={t} lang={lang} />
        <FinalCta t={t} lang={lang} />
      </main>
      <Footer t={t} lang={lang} />
    </>
  );
}
