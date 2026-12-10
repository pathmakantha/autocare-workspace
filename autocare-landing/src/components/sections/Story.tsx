'use client';
import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { Dict, Locale } from '@/i18n';
import { RevealText } from '../RevealText';
import { Phone, type Screen } from '../Phone';

const SCREENS: Screen[] = ['service-new', 'reminders', 'documents', 'expenses'];

/**
 * Pinned storytelling (desktop): one year in four chapters, scrubbed by scroll and fully
 * reversible, with the app screen for each chapter wiping in beside it. On touch and with
 * reduced motion the chapters are a plain list, each with its own screen.
 */
export function Story({ t, lang }: { t: Dict; lang: Locale }) {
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
          const shots = q('.story-shot');
          gsap.set(shots.slice(1), { clipPath: 'inset(100% 0% 0% 0%)' });
          tl.fromTo(q('.story-progress-fill'), { scaleX: 0.25 }, { scaleX: 1, ease: 'none', duration: chapters.length - 1 }, 0);
          for (let i = 1; i < chapters.length; i++) {
            const at = i - 1;
            tl.to([cards[i - 1], months[i - 1]], { yPercent: -60, opacity: 0 }, at)
              .to([cards[i], months[i]], { yPercent: 0, opacity: 1 }, at)
              .to(shots[i], { clipPath: 'inset(0% 0% 0% 0%)' }, at)
              .to(shots[i - 1], { scale: 0.94 }, at);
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
                <Phone t={t} lang={lang} screen={SCREENS[i]} className="chapter-phone" sizes="60vw" />
              </li>
            ))}
          </ol>
          <div className="story-phone" aria-hidden>
            <div className="phone story-frame">
              <div className="phone-screen">
                {SCREENS.map((sc) => (
                  <div key={sc} className="story-shot">
                    <Phone t={t} lang={lang} screen={sc} bare decorative sizes="320px" />
                  </div>
                ))}
              </div>
              <span className="phone-island" />
            </div>
          </div>
        </div>
        <div className="story-progress" aria-hidden>
          <span className="story-progress-fill" />
        </div>
      </div>
    </section>
  );
}
