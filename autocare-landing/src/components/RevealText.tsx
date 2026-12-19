'use client';
import { useRef, type ElementType } from 'react';
import { gsap, SplitText, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';

/**
 * Masked line-by-line reveal. The server renders the plain text (final state); SplitText
 * runs only after mount, on a plain-text child keyed on its text, so there is no
 * hydration mismatch. With reduced motion nothing is split.
 */
export function RevealText({
  as: Tag = 'p',
  text,
  className,
  by = 'lines',
  start = 'top 85%',
  delay = 0,
  immediate = false,
  id,
}: {
  as?: ElementType;
  text: string;
  className?: string;
  by?: 'lines' | 'words';
  start?: string;
  delay?: number;
  /** Play on mount (hero) instead of on scroll. */
  immediate?: boolean;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { reduce, full } = ctx.conditions as Record<string, boolean>;
        if (reduce) return;
        const split = SplitText.create(el, {
          type: by === 'words' ? 'lines,words' : 'lines',
          mask: 'lines',
          autoSplit: true,
          linesClass: 'rt-line',
          onSplit(self) {
            const targets = by === 'words' ? self.words : self.lines;
            return gsap.from(targets, {
              yPercent: 110,
              duration: full ? 1.05 : 0.7,
              stagger: by === 'words' ? 0.03 : 0.09,
              ease: 'expo.out',
              delay,
              scrollTrigger: immediate ? undefined : { trigger: el, start, once: true },
            });
          },
        });
        return () => split.revert();
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [text] }
  );

  return (
    <Tag ref={ref} key={text} className={className} id={id}>
      {text}
    </Tag>
  );
}
