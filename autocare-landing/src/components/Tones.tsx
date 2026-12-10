'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion';

const TONES = ['paper', 'mist', 'navy', 'sand'] as const;

/**
 * Seamless section transitions: a fixed stack of flat tone layers behind the page. As
 * each [data-tone] section takes over the middle of the screen, its tone fades in
 * (opacity only). Without JavaScript, sections keep their own backgrounds.
 */
export function Tones() {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const root = document.documentElement;
    root.classList.add('tones-on');
    const layers = Object.fromEntries(TONES.map((tn) => [tn, ref.current!.querySelector(`[data-layer="${tn}"]`)]));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (tone: string, instant = still) =>
      TONES.forEach((tn) => gsap.to(layers[tn], { opacity: tn === tone ? 1 : 0, duration: instant ? 0 : 0.7, ease: 'power2.out', overwrite: true }));
    const sections = gsap.utils.toArray<HTMLElement>('[data-tone]');
    // The section under the middle of the screen sets the tone. Measured live, so pins
    // and their spacers above never leave a stale position behind.
    let current = '';
    const pick = () => {
      const mid = window.innerHeight * 0.5;
      const hit = sections.find((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= mid && r.bottom > mid;
      });
      const tone = hit?.dataset.tone ?? current;
      if (tone && tone !== current) {
        show(tone, current === '');
        current = tone;
      }
    };
    const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: pick });
    // Re-pick once a refresh has finished (pins measured), never in the middle of one.
    ScrollTrigger.addEventListener('refresh', pick);
    pick();
    return () => {
      trigger.kill();
      ScrollTrigger.removeEventListener('refresh', pick);
      root.classList.remove('tones-on');
    };
  });
  return (
    <div ref={ref} className="tones" aria-hidden>
      {TONES.map((tn) => (
        <div key={tn} data-layer={tn} className={`tone-layer tone-${tn}`} />
      ))}
    </div>
  );
}
