'use client';
import { useRef, type ReactNode } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';

/**
 * Moves its child against the scroll. depth 0 stays put, 1 moves the most; a negative
 * depth moves with the scroll. Full motion only on desktop, a third of it on touch.
 */
export function Parallax({ depth, children, className }: { depth: number; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        if (!full && !light) return;
        const amount = depth * (full ? 22 : 7);
        gsap.fromTo(
          ref.current,
          { yPercent: amount },
          { yPercent: -amount, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top bottom', end: 'bottom top', scrub: true } }
        );
      });
      return () => mm.revert();
    },
    { scope: ref }
  );
  return (
    <div ref={ref} className={className} style={{ willChange: 'transform' }}>
      {children}
    </div>
  );
}
