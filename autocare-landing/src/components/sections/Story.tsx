'use client';
import { useRef } from 'react';
import { gsap, ScrollTrigger, useGSAP } from '@/lib/motion';
import { MQ_CONDITIONS } from '@/lib/media';
import type { Dict, Locale } from '@/i18n';
import { RevealText } from '../RevealText';
import { Phone, type Screen } from '../Phone';
import { ScreenCrop, type Crop } from '../ScreenCrop';
import { scrollToY } from '../SmoothScroll';

/** The screen for each chapter. The frame starts on Home, the screen the hero shows. */
const SCREENS: Screen[] = ['service-new', 'reminders', 'documents', 'expenses'];

/**
 * The part of each screen that is lifted out beside the phone, in image pixels of the
 * 780 × 1688 capture: the mileage field, the licence reminder, the insurance policy and
 * the month's total. They are crops of the real screens, not redrawn UI.
 */
const LIFTS: Crop[] = [
  { x: 20, y: 712, w: 740, h: 178 },
  { x: 20, y: 615, w: 740, h: 198 },
  { x: 20, y: 903, w: 740, h: 184 },
  { x: 20, y: 318, w: 740, h: 404 },
];

/** Where each chapter sits on the January to December axis. */
const AT_MONTH = [0, 2, 5, 11];
const STEP = 1.2; // timeline units per chapter
const easeTravel = gsap.parseEase('power2.inOut');

/**
 * One year in four chapters, pinned on desktop.
 *  1. Hand-off: the phone in the hero glides down into the pinned stage as the page
 *     scrolls, so the same device carries the story (no cut).
 *  2. Each chapter swaps the copy (blurred rise), wipes in its real screen and lifts the
 *     part of the screen that matters out beside the phone.
 *  3. A January to December axis fills up to each chapter's month; the four marked
 *     months are buttons that jump to their chapter.
 * Everything is scrubbed and reversible. On touch and with reduced motion the chapters
 * are a plain list, each with its own screen, and the hero phone stays where it is.
 */
export function Story({ t, lang }: { t: Dict; lang: Locale }) {
  const ref = useRef<HTMLElement>(null);
  const pinRef = useRef<ScrollTrigger | null>(null);
  const chapters = t.story.chapters;
  const total = chapters.length * STEP + 0.4;

  useGSAP(
    () => {
      const q = gsap.utils.selector(ref);
      const mm = gsap.matchMedia();
      mm.add(MQ_CONDITIONS, (ctx) => {
        const { full, light } = ctx.conditions as Record<string, boolean>;
        const root = ref.current!;
        if (full) {
          root.classList.add('is-pinned');
          const stage = q('.story-stage')[0];
          const texts = q('.chapter');
          const shots = q('.story-shot');
          const lifts = q('.story-lift');
          const fill = q('.story-axis-fill');
          const steps = q('.story-mark');
          const frame = q('.story-frame')[0];

          // The first chapter's copy is already there while the phone travels in.
          gsap.set(texts.slice(1), { autoAlpha: 0, y: 40, filter: 'blur(8px)' });
          gsap.set(shots.slice(1), { clipPath: 'inset(100% 0% 0% 0%)' });
          gsap.set(lifts, { autoAlpha: 0, xPercent: -40, scale: 0.72, transformOrigin: '0% 50%' });
          gsap.set(fill, { scaleX: 0, transformOrigin: '0% 50%' });
          gsap.set(steps, { opacity: 0.5 });

          const tl = gsap.timeline({
            defaults: { ease: 'power2.inOut', duration: 0.8 },
            scrollTrigger: {
              trigger: stage,
              start: 'top top',
              end: `+=${chapters.length * 90}%`,
              scrub: 0.8,
              pin: true,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          });
          pinRef.current = tl.scrollTrigger ?? null;

          chapters.forEach((_, i) => {
            const at = i * STEP;
            if (i > 0) {
              tl.to(texts[i - 1], { autoAlpha: 0, y: -32, filter: 'blur(8px)', duration: 0.5 }, at)
                .to(lifts[i - 1], { autoAlpha: 0, xPercent: -40, scale: 0.72, duration: 0.5 }, at)
                .to(steps[i - 1], { opacity: 0.5, duration: 0.4 }, at);
            }
            tl.to(shots[i + 1], { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7 }, at);
            if (i > 0) tl.to(texts[i], { autoAlpha: 1, y: 0, filter: 'blur(0px)', ease: 'power3.out' }, at + 0.25);
            tl.to(lifts[i], { autoAlpha: 1, xPercent: 0, scale: 1, ease: 'power3.out' }, at + 0.4)
              .to(steps[i], { opacity: 1, duration: 0.4 }, at)
              .to(fill, { scaleX: AT_MONTH[i] / 11, duration: 0.9 }, at);
          });
          tl.to({}, { duration: total - tl.duration() });

          // Hand-off from the hero phone to the pinned frame.
          const travel = document.querySelector<HTMLElement>('[data-travel]');
          if (travel && frame) {
            gsap.set(frame, { autoAlpha: 0 });
            gsap.set(travel, { transformOrigin: '0% 0%' });
            let dx = 0;
            let dy = 0;
            let scale = 1;
            const place = (p: number) => {
              const e = easeTravel(p);
              gsap.set(travel, { x: dx * e, y: dy * p, scale: 1 + (scale - 1) * e });
            };
            const measure = (end: number) => {
              gsap.set(travel, { x: 0, y: 0, scale: 1 });
              const a = travel.getBoundingClientRect();
              const b = frame.getBoundingClientRect();
              const s = stage.getBoundingClientRect();
              const startTop = a.top + window.scrollY; // the hero starts at the top of the page
              dx = b.left - a.left;
              dy = b.top - s.top - (startTop - end);
              scale = b.width / a.width;
            };
            const hand = ScrollTrigger.create({
              start: 0,
              end: () => pinRef.current?.start ?? 0,
              onRefresh: (self) => {
                measure(self.end);
                place(self.progress);
              },
              onUpdate: (self) => place(self.progress),
            });
            // At the pin the hero phone and the frame are in the same place: swap them.
            const swap = ScrollTrigger.create({
              start: () => pinRef.current?.start ?? 0,
              end: 'max',
              onToggle: (self) => {
                gsap.set(frame, { autoAlpha: self.isActive ? 1 : 0 });
                gsap.set(travel, { autoAlpha: self.isActive ? 0 : 1 });
              },
            });
            return () => {
              hand.kill();
              swap.kill();
              gsap.set([travel, frame], { clearProps: 'all' });
              root.classList.remove('is-pinned');
              pinRef.current = null;
            };
          }
          return () => {
            root.classList.remove('is-pinned');
            pinRef.current = null;
          };
        }
        if (light) {
          q('.chapter').forEach((el) => gsap.from(el, { y: 32, opacity: 0, duration: 0.8, scrollTrigger: { trigger: el, start: 'top 85%', once: true } }));
        }
      });
      return () => mm.revert();
    },
    { scope: ref }
  );

  const goTo = (i: number) => {
    const st = pinRef.current;
    if (!st) return;
    scrollToY(st.start + (st.end - st.start) * ((i * STEP + 0.95) / total));
  };

  return (
    <section ref={ref} id="how" className="story" aria-labelledby="story-title">
      <div className="story-stage">
        <div className="story-head">
          <RevealText as="h2" id="story-title" className="display-2" text={t.story.title} />
          <p className="lead">{t.story.subtitle}</p>
        </div>
        <div className="story-axis">
          <span className="story-axis-line" aria-hidden>
            <span className="story-axis-fill" />
          </span>
          <ol className="story-axis-months">
            {t.story.months.map((m, mi) => {
              const ci = AT_MONTH.indexOf(mi);
              return (
                <li key={m}>
                  {ci < 0 ? (
                    <span className="story-axis-label" aria-hidden>
                      {m}
                    </span>
                  ) : (
                    <button type="button" className="story-mark" onClick={() => goTo(ci)} aria-label={`${chapters[ci].when}: ${chapters[ci].title}`}>
                      <span className="story-dot" aria-hidden />
                      {m}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        <div className="story-body">
          <ol className="story-chapters">
            {chapters.map((c, i) => (
              <li key={c.title} className="chapter">
                <span className="chapter-when">{c.when}</span>
                <h3 className="chapter-title">{c.title}</h3>
                <p className="chapter-body">{c.body}</p>
                <Phone t={t} lang={lang} screen={SCREENS[i]} className="chapter-phone" sizes="60vw" />
              </li>
            ))}
          </ol>
          <div className="story-phone" aria-hidden>
            <div className="phone story-frame">
              <div className="phone-screen">
                {(['home', ...SCREENS] as Screen[]).map((sc) => (
                  <div key={sc} className="story-shot">
                    <Phone t={t} lang={lang} screen={sc} bare decorative sizes="320px" />
                  </div>
                ))}
              </div>
              <span className="phone-island" />
            </div>
          </div>
          <div className="story-lifts" aria-hidden>
            {LIFTS.map((l, i) => (
              <ScreenCrop key={SCREENS[i]} lang={lang} screen={SCREENS[i]} crop={l} className="story-lift" sizes="900px" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
