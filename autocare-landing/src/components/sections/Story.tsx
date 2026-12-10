'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { Dict } from '@/i18n';
import { RevealText } from '../RevealText';
import { VehicleArt } from '../art/VehicleArt';

/**
 * Pinned storytelling (desktop): one year in four chapters, scrubbed by scroll and fully
 * reversible. On touch and with reduced motion the chapters are a plain list.
 */
export function Story({ t }: { t: Dict }) {
  const ref = useRef<HTMLElement>(null);
  const chapters = t.story.chapters;

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        const root = ref.current!;
        if (full) {
          root.classList.add('is-pinned');
          const cards = q('.chapter');
          const months = q('.story-month');
          gsap.set([...cards.slice(1), ...months.slice(1)], { yPercent: 60, opacity: 0 });
          const tl = gsap.timeline({
            defaults: { ease: 'power2.inOut', duration: 1 },
            scrollTrigger: { trigger: q('.story-stage')[0], start: 'top top', end: `+=${chapters.length * 80}%`, scrub: 0.8, pin: true, anticipatePin: 1, invalidateOnRefresh: true },
          });
          tl.fromTo(q('.story-progress-fill'), { scaleX: 0.25 }, { scaleX: 1, ease: 'none', duration: chapters.length - 1 }, 0);
          const car = q('.story-car')[0] as HTMLElement;
          const road = q('.story-road')[0] as HTMLElement;
          tl.to(car, { x: () => road.clientWidth - car.clientWidth, ease: 'none', duration: chapters.length - 1 }, 0);
          for (let i = 1; i < chapters.length; i++) {
            const at = i - 1;
            tl.to([cards[i - 1], months[i - 1]], { yPercent: -60, opacity: 0 }, at).to([cards[i], months[i]], { yPercent: 0, opacity: 1 }, at);
          }
          return () => root.classList.remove('is-pinned');
        }
        if (light) {
          q('.chapter').forEach((el) => gsap.from(el, { y: 32, opacity: 0, duration: 0.8, scrollTrigger: { trigger: el, start: 'top 85%', once: true } }));
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <section ref={ref} id="how" className="story" data-tone="navy" aria-labelledby="story-title">
      <div className="story-stage">
        <div className="story-head">
          <p className="eyebrow">{t.story.eyebrow}</p>
          <RevealText as="h2" id="story-title" className="display-2" text={t.story.title} />
        </div>
        <div className="story-body">
          <div className="story-months" aria-hidden>
            {chapters.map((c) => (
              <span key={c.when} className="story-month">
                {c.when}
              </span>
            ))}
          </div>
          <ol className="story-chapters">
            {chapters.map((c, i) => (
              <li key={c.title} className="chapter">
                <span className="chapter-when">
                  {String(i + 1).padStart(2, '0')} · {c.when}
                </span>
                <h3 className="chapter-title">{c.title}</h3>
                <p className="chapter-body">{c.body}</p>
              </li>
            ))}
          </ol>
        </div>
        <div className="story-road" aria-hidden>
          <div className="story-progress">
            <span className="story-progress-fill" />
          </div>
          <div className="story-car">
            <VehicleArt bodyStyle="hatchback" className="story-car-svg" />
          </div>
        </div>
      </div>
    </section>
  );
}
