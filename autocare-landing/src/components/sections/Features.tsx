'use client';
import { useRef } from 'react';
import Image from 'next/image';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { LOCALES, LOCALE_NAMES, type Dict, type Locale } from '@/i18n';
import { RevealText } from '../RevealText';
import { Phone, type Screen } from '../Phone';

/** One card per feature (the last item is the languages, shown as the switcher). */
const CARDS: { area: string; screen: Screen; dark?: boolean }[] = [
  { area: 'scan', screen: 'scan' },
  { area: 'service', screen: 'vehicle', dark: true },
  { area: 'reminders', screen: 'reminders' },
  { area: 'documents', screen: 'documents' },
  { area: 'fuel', screen: 'fuel-pass' },
  { area: 'expenses', screen: 'expenses', dark: true },
];

/**
 * Features as a bento: the heading and a working language switcher on the left, six
 * cards on the right, each with its real screen rising out of the bottom. The cards
 * arrive in order; on desktop each screen slides up within its card as it scrolls past.
 */
export function Features({ t, lang }: { t: Dict; lang: Locale }) {
  const ref = useRef<HTMLElement>(null);
  const items = t.features.items;
  const languages = items[items.length - 1];

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, reduce } = ctx.conditions as Record<string, boolean>;
        if (reduce) return;
        gsap.from(q('.bento-card'), {
          y: 70,
          opacity: 0,
          scale: 0.97,
          duration: 1,
          stagger: 0.09,
          ease: 'expo.out',
          scrollTrigger: { trigger: q('.bento')[0], start: 'top 75%', once: true },
        });
        if (full) {
          q('.bento-shot').forEach((shot) =>
            gsap.fromTo(shot, { yPercent: 14 }, { yPercent: -4, ease: 'none', scrollTrigger: { trigger: shot.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } })
          );
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} id="features" className="features" aria-labelledby="features-title">
      <div className="bento">
        <div className="bento-intro">
          <RevealText as="h2" id="features-title" className="display-2" text={t.features.title} />
          <p className="lead">{languages.body}</p>
          <nav className="lang-pill" aria-label={languages.title}>
            {LOCALES.map((l) => (
              <a key={l} href={`/${l}#features`} lang={l} aria-current={l === lang ? 'page' : undefined}>
                {LOCALE_NAMES[l]}
              </a>
            ))}
          </nav>
        </div>
        {CARDS.map((c, i) => (
          <article key={c.area} className={`bento-card bento-${c.area}${c.dark ? ' is-dark' : ''}`}>
            <div className="bento-text">
              <h3>{items[i].title}</h3>
              <p>{items[i].body}</p>
            </div>
            <div className="bento-shot">
              {c.area === 'scan' ? (
                <Image src="/img/features/photo-scan.webp" alt={t.screens.alt.scan}
                  width={1536} height={1024} sizes="(max-width: 640px) 85vw, (max-width: 1023px) 45vw, 360px" />
              ) : (
                <Phone t={t} lang={lang} screen={c.screen} sizes="(max-width: 1023px) 60vw, 260px" />
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
