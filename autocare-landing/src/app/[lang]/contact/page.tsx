import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContactForm } from '@/components/ContactForm';
import { contactCopy } from '@/i18n/contact';
import { PublicInfoPage } from '@/components/PublicInfoPage';
import { hasLocale } from '@/i18n';
import { publicInfo } from '@/i18n/publicInfo';
import { LEGAL } from '@/lib/legal';
import { APP_URL } from '@/lib/media';
import { pageMetadata } from '@/lib/metadata';
import { contactPath } from '@/lib/site';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = publicInfo[lang];
  return pageMetadata(lang, contactPath, `${t.contact} · RiyaLog`, t.contactIntro);
}

export default async function ContactPage({ params }: Props) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = publicInfo[lang];

  const copy = contactCopy[lang];
  return (
    <PublicInfoPage lang={lang} localePath={contactPath} title={t.contact} wide>
      <p>{t.contactIntro}</p>
      <div className="contact-grid">
        <div className="contact-resources">
          <section className="contact-card" aria-labelledby="contact-faq-title">
            <h2 id="contact-faq-title">{copy.faq}</h2>
            {copy.questions.map(([question, answer]) => (
              <details key={question}><summary>{question}</summary><p>{answer}</p></details>
            ))}
          </section>
          <div className="contact-support">
            {LEGAL.contactEmail && <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>}
            <a href={`${APP_URL}/help?lang=${lang}`}>{t.help}</a>
            <a href={`${APP_URL}/profile/privacy?lang=${lang}`}>{t.accountPrivacy}</a>
          </div>
        </div>
        <ContactForm copy={copy} />
      </div>
    </PublicInfoPage>
  );
}
