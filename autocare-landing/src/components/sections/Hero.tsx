'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import { appLinks } from '@/lib/links';
import type { Dict, Locale } from '@/i18n';
import { Magnetic } from '../Magnetic';
import { Phone } from '../Phone';
import { scrollToTarget } from '../SmoothScroll';

/**
 * Hero entrance: the panel opens with a clip, the headline rises line by line from
 * behind masks, then the copy, buttons and two real app screens arrive in stages.
 * On desktop the panel, the back phone, the front phone and the notes move at four
 * different speeds as the page scrolls.
 * Everything is server-rendered in its final state; the inline script in the layout
 * hides [data-hold] elements until this timeline has set their start state.
 */
export function Hero({ t, lang }: { t: Dict; lang: Locale }) {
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
        tl.from(q('.hero-panel'), { clipPath: 'inset(30% 20% 30% 20% round 40px)', duration: full ? 1.5 : 1.1, ease: 'expo.inOut' }, 0)
          .from(q('.hero-line > span'), { yPercent: 115, duration: 1.2, stagger: 0.12 }, full ? 0.35 : 0.2)
          .from(q('[data-stage="kicker"]'), { y: 16, opacity: 0, duration: 0.8 }, 0.3)
          .from(q('[data-stage="body"]'), { y: 24, opacity: 0, duration: 0.9 }, '-=0.75')
          .from(q('[data-stage="cta"] > *'), { y: 24, opacity: 0, duration: 0.9, stagger: 0.08 }, '-=0.7')
          .from(q('.hero-phone-front'), { y: 140, opacity: 0, duration: 1.4 }, full ? 0.6 : 0.35)
          .from(q('.hero-phone-back'), { y: 180, rotate: 0, opacity: 0, duration: 1.5 }, full ? 0.75 : 0.45)
          .from(q('.hero-chip'), { y: 24, scale: 0.92, opacity: 0, duration: 0.9, stagger: 0.12 }, '-=0.9')
          .from(q('[data-stage="scroll"]'), { opacity: 0, duration: 0.6 }, '-=0.6');
        if (full) {
          // Four depths while leaving the hero: panel, back phone, front phone, notes.
          const st = { trigger: ref.current, start: 'top top', end: 'bottom top', scrub: true };
          gsap.to(q('.hero-panel'), { yPercent: 8, ease: 'none', scrollTrigger: st });
          gsap.to(q('.hero-phone-back'), { y: -60, ease: 'none', scrollTrigger: st });
          gsap.to(q('.hero-phone-front'), { y: -140, ease: 'none', scrollTrigger: st });
          gsap.to(q('.hero-chips'), { y: -240, ease: 'none', scrollTrigger: st });
          gsap.to(q('.hero-copy'), { yPercent: -14, opacity: 0.25, ease: 'none', scrollTrigger: st });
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
      <div className="hero-stage" data-hold>
        <div className="hero-panel" aria-hidden />
        <Phone t={t} lang={lang} screen="reminders" className="hero-phone hero-phone-back" sizes="(max-width: 1023px) 46vw, 260px" />
        <Phone t={t} lang={lang} screen="home" className="hero-phone hero-phone-front" priority sizes="(max-width: 1023px) 58vw, 320px" />
        <ul className="hero-chips" aria-hidden>
          <li className="hero-chip chip-a">
            <span className="dot warn" />
            {t.layers.notices[0]}
          </li>
          <li className="hero-chip chip-b">
            <span className="dot ok" />
            {t.layers.notices[1]}
          </li>
        </ul>
        <p className="hero-note">{t.screens.note}</p>
      </div>
      <p className="hero-scroll" data-stage="scroll" aria-hidden>
        {t.hero.scroll}
      </p>
    </section>
  );
}
