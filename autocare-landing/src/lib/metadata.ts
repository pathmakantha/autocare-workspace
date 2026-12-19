import type { Metadata } from 'next';
import { LOCALES, type Locale } from '@/i18n';
import { localizedUrls, SITE_NAME, siteUrl } from '@/lib/site';

const socialLocale = { en: 'en_LK', si: 'si_LK', ta: 'ta_LK' } satisfies Record<Locale, string>;

export function pageMetadata(
  locale: Locale,
  path: (locale: Locale) => string,
  title: string,
  description: string,
): Metadata {
  const canonical = siteUrl(path(locale));
  return {
    title,
    description,
    alternates: { canonical, languages: localizedUrls(path) },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: socialLocale[locale],
      alternateLocale: LOCALES.filter((language) => language !== locale).map((language) => socialLocale[language]),
      url: canonical,
      title,
      description,
      images: [{ url: siteUrl('/brand/share.png'), width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [siteUrl('/brand/share.png')],
    },
  };
}
