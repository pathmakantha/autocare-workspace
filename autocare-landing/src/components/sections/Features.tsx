'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { Dict, Locale } from '@/i18n';
import { Phone, type Screen } from '../Phone';

const SHOTS: Screen[] = ['service-new', 'reminders', 'documents', 'fuel-pass', 'expenses', 'home'];
/** The languages card shows the app in another language than the page. */
const OTHER: Record<Locale, Locale> = { en: 'si', si: 'ta', ta: 'si' };
import { RevealText } from '../RevealText';

/**
 * Stacked cards: each feature card sticks under the one before it, and as the next card
 * slides over, the one beneath recedes (scale and a shade, scrubbed). Touch gets the
 * sticky stack without the scrub; reduced motion gets a plain list.
 */
export function Features({ t, lang }: { t: Dict; lang: Locale }) {
  const ref = useRef<HTMLElement>(null);
  const items = t.features.items;

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { reduce } = ctx.conditions as Record<string, boolean>;
        if (reduce) return;
        const cards = q('.stack-card');
        cards.forEach((card, i) => {
          if (i === cards.length - 1) return;
          const next = cards[i + 1];
          const tl = gsap.timeline({ scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 20%', scrub: true } });
          tl.to(card.querySelector('.stack-inner'), { scale: 0.9, ease: 'none' }, 0).to(card.querySelector('.stack-shade'), { opacity: 0.55, ease: 'none' }, 0);
        });
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} id="features" className="features" data-tone="sand" aria-labelledby="features-title">
      <div className="features-head">
        <p className="eyebrow">{t.features.eyebrow}</p>
        <RevealText as="h2" id="features-title" className="display-2" text={t.features.title} />
      </div>
      <ol className="stack">
        {items.map((f, i) => (
          <li key={f.title} className="stack-card" style={{ top: `calc(var(--header-h) + 24px + ${i * 14}px)` }}>
            <div className={`stack-inner tone-${i % 3}`}>
              <span className="stack-num">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="stack-title">{f.title}</h3>
                <p className="stack-body">{f.body}</p>
              </div>
              <div className="stack-shot">
                <Phone t={t} lang={i === SHOTS.length - 1 ? OTHER[lang] : lang} screen={SHOTS[i]} sizes="(max-width: 1023px) 52vw, 300px" />
              </div>
              <span className="stack-shade" aria-hidden />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
