import { LOCALES, type Locale } from '@/i18n';

export const SITE_NAME = 'RiyaLog';
export const SITE_ORIGIN = new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://riyalog.com');

export function homePath(locale: Locale) {
  return locale === 'en' ? '/' : `/${locale}`;
}

export function plansPath(locale: Locale) {
  return `/${locale}/plans`;
}

export function privacyPath(locale: Locale) {
  return `/${locale}/privacy`;
}

export function contactPath(locale: Locale) {
  return `/${locale}/contact`;
}

export function legalPath(locale: Locale) {
  return `/${locale}/legal`;
}

export function termsPath(locale: Locale) {
  return `/${locale}/terms`;
}

export function siteUrl(path: string) {
  return new URL(path, SITE_ORIGIN).href;
}

export function pageLinks(path: (locale: Locale) => string): Record<Locale, string> {
  return { en: path('en'), si: path('si'), ta: path('ta') };
}

export function localizedUrls(path: (locale: Locale) => string) {
  return {
    ...Object.fromEntries(LOCALES.map((locale) => [locale, siteUrl(path(locale))])),
    'x-default': siteUrl(path('en')),
  };
}

export function refundsPath(locale: Locale) {
  return `/${locale}/refunds`;
}
