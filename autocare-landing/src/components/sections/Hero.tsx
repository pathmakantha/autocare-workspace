'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { appLinks } from '@/lib/links';
import type { Dict } from '@/i18n';
import { Magnetic } from '../Magnetic';
import { Studio } from '../Studio';
import { scrollToTarget } from '../SmoothScroll';

/**
 * Hero entrance: the picture frame opens with a clip, the headline rises line by line
 * from behind masks, then the supporting text, buttons and car arrive in stages.
 * Everything is server-rendered in its final state; the inline script in the layout
 * hides [data-hold] elements until this timeline has set their start state.
 */
export function Hero({ t }: { t: Dict }) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, reduce } = ctx.conditions as Record<string, boolean>;
        document.documentElement.classList.remove('motion-hold');
        if (reduce) return;
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
        tl.from(q('[data-frame]'), { clipPath: 'inset(18% 12% 18% 12% round 40px)', scale: 1.08, duration: full ? 1.6 : 1.1, ease: 'expo.inOut' }, 0)
          .from(q('.hero-line > span'), { yPercent: 115, duration: 1.2, stagger: 0.12 }, full ? 0.35 : 0.2)
          .from(q('[data-stage="kicker"]'), { y: 16, opacity: 0, duration: 0.8 }, 0.3)
          .from(q('[data-stage="body"]'), { y: 24, opacity: 0, duration: 0.9 }, '-=0.75')
          .from(q('[data-stage="cta"] > *'), { y: 24, opacity: 0, duration: 0.9, stagger: 0.08 }, '-=0.7')
          .from(q('[data-studio-car]'), { xPercent: full ? -28 : -14, opacity: 0, duration: 1.6 }, full ? 0.7 : 0.4)
          .from(q('[data-stage="scroll"]'), { opacity: 0, duration: 0.6 }, '-=0.6');
        if (full) {
          // Leaving the hero: the picture drifts slower than the page, the copy faster.
          gsap.to(q('[data-frame-inner]'), { yPercent: 12, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } });
          gsap.to(q('.hero-copy'), { yPercent: -18, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true } });
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} className="hero" data-tone="paper" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="eyebrow" data-hold data-stage="kicker">
          {t.hero.kicker}
        </p>
        <h1 id="hero-title" className="hero-title">
          {t.hero.lines.map((l) => (
            <span key={l} className="hero-line">
              <span data-hold>{l}</span>
            </span>
          ))}
        </h1>
        <p className="hero-body" data-hold data-stage="body">
          {t.hero.body}
        </p>
        <div className="hero-cta" data-stage="cta">
          <Magnetic>
            <a className="btn btn-solid btn-lg" href={appLinks.signUp} data-hold>
              {t.hero.primary}
            </a>
          </Magnetic>
          <a
            className="btn btn-link btn-lg"
            href="#how"
            data-hold
            onClick={(e) => {
              e.preventDefault();
              scrollToTarget('#how');
            }}
          >
            {t.hero.secondary}
            <svg aria-hidden width="14" height="14" viewBox="0 0 14 14">
              <path d="M7 1v12M1 7l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </a>
        </div>
      </div>
      <div className="hero-frame" data-frame data-hold>
        <div className="hero-frame-inner" data-frame-inner>
          <Studio slot="hero" style="hatchback" label={t.hero.artLabel} />
        </div>
      </div>
      <p className="hero-scroll" data-stage="scroll" aria-hidden>
        {t.hero.scroll}
      </p>
    </section>
  );
}
