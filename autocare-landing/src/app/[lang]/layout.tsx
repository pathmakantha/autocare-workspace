import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Inter, Noto_Sans_Sinhala, Noto_Sans_Tamil, Space_Grotesk } from 'next/font/google';
import 'lenis/dist/lenis.css';
import '../globals.css';
import { LOCALES, getDictionary, hasLocale } from '@/i18n';
import { SmoothScroll } from '@/components/SmoothScroll';

const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display', weight: ['500', '600', '700'], display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const sinhala = Noto_Sans_Sinhala({ subsets: ['sinhala'], variable: '--font-si', weight: ['400', '500', '600', '700'], display: 'swap' });
const tamil = Noto_Sans_Tamil({ subsets: ['tamil'], variable: '--font-ta', weight: ['400', '500', '600', '700'], display: 'swap' });

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    title: t.meta.title,
    description: t.meta.description,
    alternates: { languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])) },
  };
}

export const viewport: Viewport = { themeColor: '#F5F4EF', width: 'device-width', initialScale: 1 };

/**
 * Before first paint: if motion is allowed, hold the hero's [data-hold] elements hidden
 * so the entrance starts from its first frame instead of flashing the final layout. The
 * hero removes the class as it starts; if JavaScript never runs, the timeout shows
 * everything anyway.
 */
const HOLD = `(function(){try{var d=document.documentElement;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('motion-hold');setTimeout(function(){d.classList.remove('motion-hold')},2600)}}catch(e){}})();`;

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <html lang={lang} className={`${display.variable} ${body.variable} ${sinhala.variable} ${tamil.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HOLD }} />
      </head>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
