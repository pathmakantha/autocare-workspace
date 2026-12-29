import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Caveat, Noto_Sans_Sinhala, Noto_Sans_Tamil, Plus_Jakarta_Sans } from 'next/font/google';
import 'lenis/dist/lenis.css';
import '../globals.css';
import { LOCALES, hasLocale } from '@/i18n';
import { SITE_ORIGIN } from '@/lib/site';
import { SmoothScroll } from '@/components/SmoothScroll';
import { Analytics } from '@/components/Analytics';

// One family for display and body: Plus Jakarta Sans, with Noto for Sinhala and Tamil.
const sans = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans', weight: ['400', '500', '600', '700', '800'], display: 'swap' });
const sinhala = Noto_Sans_Sinhala({ subsets: ['sinhala'], variable: '--font-si', weight: ['400', '500', '600', '700'], display: 'swap' });
const tamil = Noto_Sans_Tamil({ subsets: ['tamil'], variable: '--font-ta', weight: ['400', '500', '600', '700'], display: 'swap' });
// Only for the short handwritten note above the English plan cards.
const note = Caveat({ subsets: ['latin'], variable: '--font-note', weight: ['700'], display: 'swap', preload: false });

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  metadataBase: SITE_ORIGIN,
  applicationName: 'RiyaLog',
  // Google shows a site's favicon from the homepage's icon links; it wants a square icon
  // in a multiple of 48px. /favicon.ico (48px) comes from the app build.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/icon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large' } },
};

export const viewport: Viewport = { themeColor: '#F4F8FF', width: 'device-width', initialScale: 1 };

/**
 * Before first paint: if motion is allowed, hold the hero's [data-hold] elements hidden
 * so the entrance starts from its first frame instead of flashing the final layout. The
 * hero removes the class as it starts; if JavaScript never runs, the timeout shows
 * everything anyway.
 */
const HOLD = `(function(){try{var d=document.documentElement;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('motion-hold');setTimeout(function(){d.classList.remove('motion-hold')},2600)}}catch(e){}})();`;

/**
 * The site's root address is also the app's: someone already signed in (or using the app
 * as a guest) on this device goes straight to the app instead of the website. The keys
 * are the app's own storage keys.
 */
const SIGNED_IN = `(function(){try{if(location.pathname==='/'&&(localStorage.getItem('authToken')||localStorage.getItem('autocare:guestData'))){location.replace('/home')}}catch(e){}})();`;

export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <html lang={lang} className={`${sans.variable} ${sinhala.variable} ${tamil.variable} ${note.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SIGNED_IN }} />
        <script dangerouslySetInnerHTML={{ __html: HOLD }} />
        <Analytics />
      </head>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
