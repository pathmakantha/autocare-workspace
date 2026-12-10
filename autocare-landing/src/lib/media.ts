/**
 * The three motion modes. Every animation is built inside gsap.matchMedia() with these
 * conditions, so each mode gets its own timelines and GSAP reverts them on change.
 *  - full:   desktop, pins, scrubs and the horizontal gallery
 *  - light:  phones and tablets, native scrolling, short reveals only, no pins
 *  - reduce: prefers-reduced-motion, everything shown in its final state
 */
export const MQ = {
  full: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
  light: '(max-width: 1023.98px) and (prefers-reduced-motion: no-preference)',
  reduce: '(prefers-reduced-motion: reduce)',
} as const;

export const MQ_CONDITIONS = { full: MQ.full, light: MQ.light, reduce: MQ.reduce };
export type MotionMode = { full: boolean; light: boolean; reduce: boolean };

/** Magnetic buttons and Lenis are only for a real mouse or trackpad. */
export const FINE_POINTER = '(hover: hover) and (pointer: fine)';

export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'https://autocare-lk.vercel.app').replace(/\/$/, '');
