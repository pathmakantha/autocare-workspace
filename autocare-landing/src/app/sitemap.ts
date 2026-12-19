import type { MetadataRoute } from 'next';
import { LOCALES } from '@/i18n';
import { contactPath, homePath, legalPath, localizedUrls, plansPath, privacyPath, siteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [homePath, plansPath, privacyPath, contactPath, legalPath].flatMap((path) =>
    LOCALES.map((locale) => ({
      url: siteUrl(path(locale)),
      alternates: { languages: localizedUrls(path) },
    })),
  );
}
