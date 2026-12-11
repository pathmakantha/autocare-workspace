import type { MetadataRoute } from 'next';
import { LOCALES } from '@/i18n';
import { homePath, localizedUrls, privacyPath, siteUrl } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [homePath, privacyPath].flatMap((path) =>
    LOCALES.map((locale) => ({
      url: siteUrl(path(locale)),
      alternates: { languages: localizedUrls(path) },
    })),
  );
}
