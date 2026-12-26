import { prepaid } from '@/i18n/prepaid';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { hasLocale, fmt } from '@/i18n';
import { getPrivacyText } from '@/i18n/privacy';
import { pageMetadata } from '@/lib/metadata';
import { privacyPath } from '@/lib/site';
import { LEGAL } from '@/lib/legal';
import { PublicInfoPage } from '@/components/PublicInfoPage';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const descriptions = {
    en: 'Read how RiyaLog collects, uses and protects your account, vehicle records and Fuel Pass data.',
    si: 'RiyaLog ඔබේ ගිණුම් තොරතුරු, වාහන වාර්තා සහ ඉන්ධන පාස් දත්ත භාවිත කරන සහ ආරක්ෂා කරන ආකාරය.',
    ta: 'உங்கள் கணக்கு, வாகனப் பதிவுகள் மற்றும் எரிபொருள் அனுமதித் தரவை RiyaLog எவ்வாறு பயன்படுத்திப் பாதுகாக்கிறது.',
  };
  return pageMetadata(lang, privacyPath, `${getPrivacyText(lang).title} · RiyaLog`, descriptions[lang]);
}

export default async function PrivacyPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const p = getPrivacyText(lang);
  const date = new Date(`${LEGAL.updated}T00:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : `${lang}-LK`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const fill = (s: string) =>
    fmt(s, { operator: LEGAL.operator ?? p.operatorMissing, email: LEGAL.contactEmail ?? p.contactMissing });

  return (
    <PublicInfoPage lang={lang} localePath={privacyPath} title={p.title}>
      <p className="legal-date">{fmt(p.updated, { date })}</p>
      <p>{fill(p.intro)}</p>
      {"1" === process.env.NEXT_PUBLIC_TERMS_PREVIEW && (
        <section><h2>PayHere Sandbox</h2><p>{prepaid[lang].privacy}</p></section>
      )}
      {p.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.body.map((b, i) =>
            Array.isArray(b) ? (
              <ul key={i}>
                {b.map((li) => (
                  <li key={li}>{fill(li)}</li>
                ))}
              </ul>
            ) : (
              <p key={i}>{fill(b)}</p>
            )
          )}
        </section>
      ))}
    </PublicInfoPage>
  );
}
