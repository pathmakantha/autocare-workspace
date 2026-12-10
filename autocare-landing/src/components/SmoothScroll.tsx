'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from '@/lib/motion';
import { FINE_POINTER, MQ } from '@/lib/media';

let lenis: Lenis | null = null;
/** Scrolls to an element through Lenis when it runs, natively otherwise. */
export function scrollToTarget(target: HTMLElement | string) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { offset: -72 });
  else el.scrollIntoView({ behavior: matchMedia(MQ.reduce).matches ? 'auto' : 'smooth', block: 'start' });
}

/** Scrolls to an absolute position (used by pinned sections' step buttons). */
export function scrollToY(y: number) {
  if (lenis) lenis.scrollTo(y, { duration: 1 });
  else window.scrollTo({ top: y, behavior: matchMedia(MQ.reduce).matches ? 'auto' : 'smooth' });
}

/**
 * Lenis smooth scrolling for mouse and trackpad only, driven by gsap.ticker so
 * ScrollTrigger and Lenis read the same frame. Touch keeps native scrolling (Lenis
 * leaves touch alone unless syncTouch is set), and keys are never intercepted.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const fine = matchMedia(FINE_POINTER);
    const reduce = matchMedia(MQ.reduce);
    let tick: ((t: number) => void) | null = null;

    const start = () => {
      if (lenis || !fine.matches || reduce.matches) return;
      lenis = new Lenis({ autoRaf: false, lerp: 0.11, wheelMultiplier: 1 });
      lenis.on('scroll', ScrollTrigger.update);
      tick = (t: number) => lenis?.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    };
    const stop = () => {
      if (tick) gsap.ticker.remove(tick);
      tick = null;
      lenis?.destroy();
      lenis = null;
    };
    const sync = () => (fine.matches && !reduce.matches ? start() : stop());
    sync();
    fine.addEventListener('change', sync);
    reduce.addEventListener('change', sync);
    return () => {
      fine.removeEventListener('change', sync);
      reduce.removeEventListener('change', sync);
      stop();
    };
  }, []);

  // New page, new layout: measure every trigger again.
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return null;
}
