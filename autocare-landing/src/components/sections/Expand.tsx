'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { Dict, Locale } from '@/i18n';
import { RevealText } from '../RevealText';
import { Phone } from '../Phone';

/**
 * Scroll-controlled expansion: a framed window opens to full-bleed as the section is
 * scrolled (pinned on desktop). Inside, three real app screens rise at different
 * speeds. On touch the window simply opens once as it enters.
 */
export function Expand({ t, lang }: { t: Dict; lang: Locale }) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        if (full) {
          const tl = gsap.timeline({
            scrollTrigger: { trigger: q('.expand-pin')[0], start: 'top top', end: '+=140%', scrub: 0.6, pin: true, anticipatePin: 1 },
          });
          tl.fromTo(q('.expand-window'), { clipPath: 'inset(14% 22% 14% 22% round 32px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none' }, 0)
            .fromTo(q('.expand-scene'), { scale: 1.25 }, { scale: 1, ease: 'none' }, 0)
            .fromTo(q('[data-depth="1"]'), { yPercent: 30 }, { yPercent: 4, ease: 'none' }, 0)
            .fromTo(q('[data-depth="2"]'), { yPercent: 46 }, { yPercent: -2, ease: 'none' }, 0)
            .fromTo(q('[data-depth="3"]'), { yPercent: 62 }, { yPercent: 8, ease: 'none' }, 0)
            .fromTo(q('.expand-caption'), { opacity: 0, y: 40 }, { opacity: 1, y: 0, ease: 'power2.out', duration: 0.35 }, 0.55);
        } else if (light) {
          gsap.from(q('.expand-window'), {
            clipPath: 'inset(8% 6% 8% 6% round 24px)',
            duration: 1.1,
            ease: 'expo.out',
            scrollTrigger: { trigger: q('.expand-window')[0], start: 'top 80%', once: true },
          });
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} className="expand" data-tone="mist" aria-labelledby="expand-title">
      <div className="expand-head">
        <p className="eyebrow">{t.expand.eyebrow}</p>
        <RevealText as="h2" id="expand-title" className="display-2" text={t.expand.title} />
      </div>
      <div className="expand-pin">
        <div className="expand-window">
          <div className="expand-scene">
            <div className="expand-phone ep-1" data-depth="1">
              <Phone t={t} lang={lang} screen="vehicle" sizes="(max-width: 1023px) 34vw, 300px" />
            </div>
            <div className="expand-phone ep-2" data-depth="2">
              <Phone t={t} lang={lang} screen="expenses" sizes="(max-width: 1023px) 40vw, 340px" />
            </div>
            <div className="expand-phone ep-3" data-depth="3">
              <Phone t={t} lang={lang} screen="documents" sizes="(max-width: 1023px) 34vw, 300px" />
            </div>
          </div>
        </div>
        <p className="expand-caption">{t.expand.body}</p>
      </div>
    </section>
  );
}
