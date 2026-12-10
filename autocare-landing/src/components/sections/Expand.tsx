'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { Dict } from '@/i18n';
import { RevealText } from '../RevealText';
import { VehicleArt } from '../art/VehicleArt';
import { PHOTOS } from '@/lib/photos';

/**
 * Scroll-controlled expansion: a framed window opens to full-bleed as the section is
 * scrolled (pinned on desktop). Inside, three rows of vehicles move at different
 * speeds. On touch the window simply opens once as it enters.
 */
export function Expand({ t }: { t: Dict }) {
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
            .fromTo(q('[data-row="far"]'), { xPercent: 6 }, { xPercent: -6, ease: 'none' }, 0)
            .fromTo(q('[data-row="mid"]'), { xPercent: -10 }, { xPercent: 10, ease: 'none' }, 0)
            .fromTo(q('[data-row="near"]'), { xPercent: 16 }, { xPercent: -16, ease: 'none' }, 0)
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

  const photo = PHOTOS.expand;
  return (
    <section ref={ref} className="expand" data-tone="mist" aria-labelledby="expand-title">
      <div className="expand-head">
        <p className="eyebrow">{t.expand.eyebrow}</p>
        <RevealText as="h2" id="expand-title" className="display-2" text={t.expand.title} />
      </div>
      <div className="expand-pin">
        <div className="expand-window">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="expand-scene expand-photo" src={photo.src} alt={photo.alt} loading="lazy" />
          ) : (
            <div className="expand-scene" role="img" aria-label={t.expand.body}>
              <div className="expand-row" data-row="far">
                {(['van', 'sedan', 'kei', 'pickup'] as const).map((s) => (
                  <VehicleArt key={s} bodyStyle={s} className="row-svg" />
                ))}
              </div>
              <div className="expand-row" data-row="mid">
                {(['scooter', 'suv', 'threeWheeler', 'hatchback'] as const).map((s) => (
                  <VehicleArt key={s} bodyStyle={s} className="row-svg" />
                ))}
              </div>
              <div className="expand-row" data-row="near">
                {(['motorcycle', 'sedan', 'van'] as const).map((s, i) => (
                  <VehicleArt key={s + i} bodyStyle={s} className="row-svg" />
                ))}
              </div>
            </div>
          )}
        </div>
        <p className="expand-caption">{t.expand.body}</p>
      </div>
    </section>
  );
}
