'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { appLinks } from '@/lib/links';
import type { Dict, Locale } from '@/i18n';
import { Magnetic } from '../Magnetic';
import { RevealText } from '../RevealText';
import { Phone } from '../Phone';

/** Final call to action: the panel opens from a small window to the full width, then the copy rises. */
export function FinalCta({ t, lang }: { t: Dict; lang: Locale }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        if (full) {
          gsap.fromTo(
            q('.cta-panel'),
            { clipPath: 'inset(22% 30% 22% 30% round 40px)' },
            { clipPath: 'inset(0% 0% 0% 0% round 28px)', ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top 85%', end: 'top 15%', scrub: 0.6 } }
          );
          gsap.fromTo(q('.cta-phone'), { yPercent: 30 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'bottom top', scrub: true } });
        }
        if (full || light) {
          gsap.from(q('.cta-actions > *'), { y: 24, opacity: 0, stagger: 0.08, duration: 0.8, scrollTrigger: { trigger: q('.cta-actions')[0], start: 'top 90%', once: true } });
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} className="final" data-tone="paper" aria-labelledby="cta-title">
      <div className="cta-panel">
        <div className="cta-phone" aria-hidden>
          <Phone t={t} lang={lang} screen="vehicle" decorative sizes="(max-width: 1023px) 60vw, 320px" />
        </div>
        <RevealText as="h2" id="cta-title" className="display-1 cta-title" text={t.cta.title} by="words" />
        <p className="cta-body">{t.cta.body}</p>
        <div className="cta-actions">
          <Magnetic>
            <a className="btn btn-light btn-lg" href={appLinks.signUp}>
              {t.cta.primary}
            </a>
          </Magnetic>
          <a className="btn btn-outline-light btn-lg" href={appLinks.signIn}>
            {t.cta.secondary}
          </a>
        </div>
      </div>
    </section>
  );
}
