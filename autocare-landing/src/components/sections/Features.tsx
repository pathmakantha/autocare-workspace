'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { LOCALES, LOCALE_NAMES, type Dict, type Locale } from '@/i18n';
import { RevealText } from '../RevealText';
import { Phone, type Screen } from '../Phone';

/** One card per feature after photo scan (the last item is the languages, shown as the switcher). */
const CARDS: { area: string; screen: Screen; dark?: boolean }[] = [
  { area: 'service', screen: 'vehicle', dark: true },
  { area: 'reminders', screen: 'reminders' },
  { area: 'documents', screen: 'documents' },
  { area: 'fuel', screen: 'fuel-pass' },
  { area: 'expenses', screen: 'expenses', dark: true },
];

/**
 * Features as a bento: the heading and a working language switcher on the left, six
 * cards on the right, each with its real screen rising out of the bottom. Photo scan leads.
 * The cards arrive in order; on desktop each screen slides up within its card as it scrolls past.
 */
export function Features({ t, lang }: { t: Dict; lang: Locale }) {
  const ref = useRef<HTMLElement>(null);
  const [scan, ...items] = t.features.items;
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
        <article className="bento-card bento-scan">
          <div className="bento-text">
            <h3>{scan.title}</h3>
            <p>{scan.body}</p>
            <ul className="scan-points">
              <li>
                <ReviewIcon />
                {t.features.scan.points[0]}
              </li>
              <li>
                <DeviceIcon />
                {t.features.scan.points[1]}
              </li>
            </ul>
          </div>
          <div className="bento-shot">
            <Phone t={t} lang={lang} screen="scan" sizes="(max-width: 1023px) 60vw, 280px" />
          </div>
        </article>
        {CARDS.map((c, i) => (
          <article key={c.area} className={`bento-card bento-${c.area}${c.dark ? ' is-dark' : ''}`}>
            <div className="bento-text">
              <h3>{items[i].title}</h3>
              <p>{items[i].body}</p>
            </div>
            <div className="bento-shot">
              <Phone t={t} lang={lang} screen={c.screen} sizes="(max-width: 1023px) 60vw, 260px" />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

const ICON = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

/** A pencil: you correct what was read. */
function ReviewIcon() {
  return (
    <svg {...ICON}>
      <path d="M4 20l1-4.2L16.3 4.5a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19 4 20z" />
      <path d="M14 7l3 3M13 20h7" />
    </svg>
  );
}

/** A phone with a lock: the photo is read on the device. */
function DeviceIcon() {
  return (
    <svg {...ICON}>
      <rect x="5.5" y="2.5" width="13" height="19" rx="3" />
      <rect x="9" y="11" width="6" height="4.5" rx="1" />
      <path d="M10.2 11V9.6a1.8 1.8 0 0 1 3.6 0V11" />
    </svg>
  );
}
