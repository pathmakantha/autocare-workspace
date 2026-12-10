'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { catalogBrands, catalogModels, type BodyStyle, type VehicleCategory } from '@/lib/catalog';
import type { Dict } from '@/i18n';
import { RevealText } from '../RevealText';
import { VehicleArt } from '../art/VehicleArt';
import { scrollToY } from '../SmoothScroll';

const ORDER: BodyStyle[] = ['hatchback', 'sedan', 'suv', 'kei', 'van', 'pickup', 'threeWheeler', 'motorcycle', 'scooter'];
const CATS: VehicleCategory[] = ['CAR', 'VAN', 'THREE_WHEELER', 'MOTORCYCLE'];

/** Up to three real catalogue models drawn with this body style. */
function examples(style: BodyStyle): string[] {
  const out: string[] = [];
  for (const c of CATS)
    for (const b of catalogBrands(c))
      for (const m of catalogModels(c, b)) if (m.style === style && out.length < 3 && !out.some((x) => x.startsWith(b))) out.push(`${b} ${m.name}`);
  return out;
}

/**
 * Horizontal gallery of the body styles the app draws. Desktop: pinned, and vertical
 * scroll moves the track sideways. Touch: a native swipe row with snap points.
 */
export function Gallery({ t }: { t: Dict }) {
  const ref = useRef<HTMLElement>(null);
  const stRef = useRef<ScrollTrigger | null>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full } = ctx.conditions as Record<string, boolean>;
        if (!full) return;
        const track = q('.gallery-track')[0] as HTMLElement;
        const distance = () => track.scrollWidth - window.innerWidth + 80;
        const tween = gsap.to(track, {
          x: () => -distance(),
          ease: 'none',
          scrollTrigger: { trigger: q('.gallery-pin')[0], start: 'top top', end: () => `+=${distance()}`, scrub: 0.6, pin: true, anticipatePin: 1, invalidateOnRefresh: true },
        });
        stRef.current = tween.scrollTrigger ?? null;
        // Cards drift a little against the track for depth.
        q('.gallery-card .gallery-svg').forEach((svg) =>
          gsap.fromTo(svg, { xPercent: 10 }, { xPercent: -10, ease: 'none', scrollTrigger: { trigger: svg, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } })
        );
        return () => {
          stRef.current = null;
        };
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  /** A focused card inside the pinned track is scrolled into view. */
  const onFocus = (i: number) => {
    const st = stRef.current;
    if (!st) return;
    scrollToY(st.start + (i / (ORDER.length - 1)) * (st.end - st.start));
  };

  return (
    <section ref={ref} id="vehicles" className="gallery" data-tone="paper" aria-labelledby="gallery-title">
      <div className="gallery-pin">
        <div className="gallery-head">
          <p className="eyebrow">{t.gallery.eyebrow}</p>
          <RevealText as="h2" id="gallery-title" className="display-2" text={t.gallery.title} />
          <p className="muted gallery-body">{t.gallery.body}</p>
        </div>
        <ul className="gallery-track" aria-label={t.gallery.title}>
          {ORDER.map((s, i) => (
            <li key={s} className="gallery-card" tabIndex={0} onFocus={() => onFocus(i)}>
              <span className="num">{String(i + 1).padStart(2, '0')}</span>
              <div className="gallery-art">
                <VehicleArt bodyStyle={s} className="gallery-svg" />
              </div>
              <h3>{t.gallery.styles[s]}</h3>
              <p className="muted small">{examples(s).join(' · ')}</p>
            </li>
          ))}
        </ul>
        <p className="gallery-hint muted small">{t.gallery.hint}</p>
      </div>
    </section>
  );
}
