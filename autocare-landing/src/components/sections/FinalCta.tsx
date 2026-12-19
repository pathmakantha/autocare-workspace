'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { appLinks } from '@/lib/links';
import type { Dict, Locale } from '@/i18n';
import { Magnetic } from '../Magnetic';
import { RevealText } from '../RevealText';
import { VehiclePhoto } from '../art/VehiclePhoto';
import { ScreenCrop } from '../ScreenCrop';

/**
 * Closing call to action. Beside the copy, the documents list from the app (licence,
 * emission certificate, insurance) stands behind a car; on desktop the list rises and
 * the car drives in as the section scrolls into view.
 */
// The first three documents on the real Documents screen. Sinhala and Tamil rows are
// taller, so each language has its own window (in the screenshot's 780 x 1688 pixels).
const DOC_CROP: Record<Locale, { x: number; y: number; w: number; h: number }> = {
  en: { x: 20, y: 540, w: 740, h: 536 },
  si: { x: 20, y: 548, w: 740, h: 600 },
  ta: { x: 20, y: 600, w: 740, h: 596 },
};

export function FinalCta({ t, lang, compact = false }: { t: Dict; lang: Locale; compact?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      if (compact) return;
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        if (full) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: 'top 85%', end: 'top 25%', scrub: 0.8 } });
          tl.from(q('.cta-panel'), { clipPath: 'inset(10% 8% 10% 8% round 48px)', ease: 'none', duration: 1 }, 0)
            .from(q('.cta-card'), { y: 120, rotate: 4, opacity: 0, ease: 'power3.out', duration: 0.8 }, 0.15)
            .from(q('.cta-car'), { xPercent: 70, opacity: 0, ease: 'power3.out', duration: 0.8 }, 0.35);
        }
        if (full || light) {
          gsap.from(q('.cta-actions > *'), { y: 24, opacity: 0, stagger: 0.08, duration: 0.8, scrollTrigger: { trigger: q('.cta-actions')[0], start: 'top 90%', once: true } });
        }
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [compact], revertOnUpdate: true }
  );

  return (
    <section ref={ref} className={compact ? 'final final-compact' : 'final'} aria-labelledby="cta-title">
      <div className="cta-panel">
        <div className="cta-copy">
          {compact
            ? <h2 id="cta-title" className="display-1 cta-title">{t.cta.title}</h2>
            : <RevealText as="h2" id="cta-title" className="display-1 cta-title" text={t.cta.title} by="words" />}
          <p className="lead">{t.cta.body}</p>
          <div className="cta-actions">
            <Magnetic>
              <a className="btn btn-solid btn-lg" href={appLinks.signUp(lang)}>
                {t.cta.primary}
              </a>
            </Magnetic>
            <a className="btn btn-link btn-lg" href={appLinks.signIn(lang)}>
              {t.cta.secondary}
            </a>
          </div>
        </div>
        <div className="cta-art" aria-hidden>
          <ScreenCrop lang={lang} screen="documents" crop={DOC_CROP[lang]} className="cta-card" sizes="520px" />
          <div className="cta-car">
            <VehiclePhoto bodyStyle="hatchback" className="cta-img" sizes="(max-width: 1023px) 70vw, 420px" />
          </div>
        </div>
      </div>
    </section>
  );
}
