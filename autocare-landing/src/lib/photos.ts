/**
 * Photography for the marketing site. None exists yet, so every slot is null and shows
 * the app's vehicle drawing instead. To use a real photo, put the file in /public/photos
 * and set the slot, for example:
 *   hero: { src: '/photos/hero.jpg', alt: 'A silver Toyota Aqua parked in Colombo' }
 * Use landscape images at least 2400px wide; the expand slot is shown full-bleed.
 */
export type PhotoSlot = 'hero' | 'expand' | 'cta';
export const PHOTOS: Record<PhotoSlot, { src: string; alt: string } | null> = {
  hero: null,
  expand: null,
  cta: null,
};
