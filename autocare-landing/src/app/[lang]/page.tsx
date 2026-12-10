import { notFound } from 'next/navigation';
import { getDictionary, hasLocale } from '@/i18n';
import { Header } from '@/components/Header';
import { Tones } from '@/components/Tones';
import { Hero } from '@/components/sections/Hero';
import { Expand } from '@/components/sections/Expand';
import { Layers } from '@/components/sections/Layers';
import { Story } from '@/components/sections/Story';
import { Demo } from '@/components/sections/Demo';
import { Gallery } from '@/components/sections/Gallery';
import { Features } from '@/components/sections/Features';
import { FinalCta } from '@/components/sections/FinalCta';
import { Footer } from '@/components/Footer';

export default async function Page({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <>
      <Tones />
      <Header t={t} lang={lang} />
      <main id="main" tabIndex={-1}>
        <Hero t={t} />
        <Expand t={t} />
        <Layers t={t} />
        <Story t={t} />
        <Demo t={t} />
        <Gallery t={t} />
        <Features t={t} />
        <FinalCta t={t} />
      </main>
      <Footer t={t} lang={lang} />
    </>
  );
}
