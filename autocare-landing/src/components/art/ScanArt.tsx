'use client';
import { useRef } from 'react';
import Image from 'next/image';
import { gsap, useGSAP } from '@/lib/motion';
import { FINE_POINTER, MQ } from '@/lib/media';

/**
 * A service invoice becoming a digital vehicle record: one rendered scene (1536×1024),
 * cut into layers so the scanning line can pass over the paper and the ticks can land
 * one by one. It carries no words, so every language uses the same files. Layer
 * positions are in globals.css (.scan-*). Without motion it shows the finished scene.
 */
const TICKS = [1, 2, 3];
/** Where the scanning line starts and rests, in scene pixels along the paper's own slope. */
const START = { x: 0, y: 0, opacity: 0 };
const END = { x: 78, y: 790 };
const REST = { x: 45, y: 452 };

export function ScanArt({ alt }: { alt: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    (_, contextSafe) => {
      const root = ref.current;
      if (!root || !contextSafe) return;
      const q = gsap.utils.selector(root);
      const sweep = () =>
        gsap
          .timeline()
          .set(q('.scan-beam'), START)
          .to(q('.scan-beam'), { opacity: 1, duration: 0.25, ease: 'none' })
          .to(q('.scan-beam'), { ...END, duration: 1.5, ease: 'sine.inOut' }, '<')
          .to(q('.scan-beam'), { ...REST, duration: 0.9, ease: 'sine.inOut' });

      const mm = gsap.matchMedia();
      mm.add({ full: MQ.full, light: MQ.light }, () => {
        gsap.set(q('.scan-beam'), { opacity: 0 });
        const intro = gsap
          .timeline({ scrollTrigger: { trigger: root, start: 'top 72%', once: true } })
          .from(q('.scan-paper'), { y: 28, opacity: 0, duration: 0.9 }, 0)
          .from(q('.scan-phone'), { y: 56, opacity: 0, duration: 1.1 }, 0.15)
          .from(q('.scan-tick'), { scale: 0, duration: 0.5, ease: 'back.out(2)', stagger: 0.32 }, 1.35)
          .add(sweep(), 0.7);

        // A mouse over the card runs the scan again. Touch screens only get the entrance.
        const card = root.closest('.bento-card');
        if (!card || !window.matchMedia(FINE_POINTER).matches) return;
        let again: gsap.core.Timeline | undefined;
        const replay = contextSafe(() => {
          if (intro.progress() < 1 || again?.isActive()) return;
          again = sweep();
        });
        card.addEventListener('mouseenter', replay);
        return () => card.removeEventListener('mouseenter', replay);
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className="scan-art" role="img" aria-label={alt}>
      <div className="scan-layer scan-paper">
        <Image src="/img/scan/invoice.webp" alt="" width={1536} height={1024} />
      </div>
      <svg className="scan-lines" viewBox="0 0 1536 1024" aria-hidden="true">
        <defs>
          <linearGradient id="scan-trail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2563eb" stopOpacity="0" />
            <stop offset="1" stopColor="#2563eb" stopOpacity="0.26" />
          </linearGradient>
          <linearGradient id="scan-core" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#2563eb" stopOpacity="0" />
            <stop offset="0.12" stopColor="#2563eb" />
            <stop offset="0.5" stopColor="#6ea0ff" />
            <stop offset="0.88" stopColor="#2563eb" />
            <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* Parked here without motion; GSAP moves it otherwise. */}
        <g className="scan-beam" transform={`translate(${REST.x} ${REST.y})`}>
          <g transform="translate(99 163) skewY(-6.32)">
            <rect x="0" y="-130" width="585" height="130" fill="url(#scan-trail)" />
            <rect x="-34" y="-9" width="653" height="18" rx="9" fill="url(#scan-core)" opacity="0.22" />
            <rect x="-34" y="-3.5" width="653" height="7" rx="3.5" fill="url(#scan-core)" />
          </g>
        </g>
      </svg>
      <div className="scan-layer scan-phone">
        <div className="scan-float">
          <Image src="/img/scan/phone.webp" alt="" width={510} height={914} />
          {TICKS.map((n) => (
            <Image key={n} className={`scan-tick scan-tick-${n}`} src={`/img/scan/tick-${n}.webp`} alt="" width={76} height={76} />
          ))}
        </div>
      </div>
    </div>
  );
}
