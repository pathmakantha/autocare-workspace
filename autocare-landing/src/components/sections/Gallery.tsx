'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { BodyStyle, VehicleCategory } from '@/lib/catalog';
import type { Dict } from '@/i18n';
import { RevealText } from '../RevealText';
import { VehiclePhoto } from '../art/VehiclePhoto';

const ROW: { cat: VehicleCategory; style: BodyStyle }[] = [
  { cat: 'CAR', style: 'hatchback' },
  { cat: 'VAN', style: 'van' },
  { cat: 'MOTORCYCLE', style: 'motorcycle' },
  { cat: 'THREE_WHEELER', style: 'threeWheeler' },
];

/**
 * The four kinds of vehicle the app takes. On desktop they rise into place one after
 * another as the section scrolls into view (scrubbed, so they settle back on the way up);
 * on touch they arrive once.
 */
export function Gallery({ t }: { t: Dict }) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        const arts = q('.vehicle-art');
        if (full) {
          const tl = gsap.timeline({ scrollTrigger: { trigger: q('.vehicles-row')[0], start: 'top 95%', end: 'top 40%', scrub: 0.8 } });
          arts.forEach((a, i) => tl.from(a, { yPercent: 40, scale: 0.86, opacity: 0, ease: 'power3.out', duration: 1 }, i * 0.18));
          tl.from(q('.vehicle-name'), { y: 16, opacity: 0, stagger: 0.12, duration: 0.6 }, 0.6);
        } else if (light) {
          gsap.from(arts, { yPercent: 20, opacity: 0, stagger: 0.1, duration: 0.9, ease: 'expo.out', scrollTrigger: { trigger: q('.vehicles-row')[0], start: 'top 85%', once: true } });
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} id="vehicles" className="vehicles" aria-labelledby="gallery-title">
      <div className="vehicles-head">
        <RevealText as="h2" id="gallery-title" className="display-1" text={t.gallery.title} />
        <p className="lead">{t.gallery.body}</p>
      </div>
      <div className="vehicles-stage">
        <span className="vehicles-ground" aria-hidden />
        <ul className="vehicles-row">
          {ROW.map((v) => (
            <li key={v.cat}>
              <div className="vehicle-art">
                <VehiclePhoto bodyStyle={v.style} className="vehicle-img" sizes="(max-width: 1023px) 45vw, 300px" />
              </div>
              <span className="vehicle-name">{t.demo.categories[v.cat]}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
