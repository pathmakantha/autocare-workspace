import Image from 'next/image';
import type { BodyStyle } from '@/lib/catalog';

/**
 * Vehicle images made for AutoCare in ChatGPT (transparent WebP in /public/vehicles).
 * There is no sedan or scooter image yet, so those use the nearest one: add
 * /public/vehicles/sedan.webp or scooter.webp and an entry here to give them their own.
 */
const PHOTOS: Record<string, { src: string; w: number; h: number }> = {
  hatchback: { src: '/vehicles/hatchback.webp', w: 1100, h: 581 },
  kei: { src: '/vehicles/kei.webp', w: 1100, h: 769 },
  suv: { src: '/vehicles/suv.webp', w: 1100, h: 576 },
  pickup: { src: '/vehicles/pickup.webp', w: 626, h: 312 },
  van: { src: '/vehicles/van.webp', w: 1100, h: 708 },
  motorcycle: { src: '/vehicles/motorcycle.webp', w: 1100, h: 945 },
  threeWheeler: { src: '/vehicles/three-wheeler.webp', w: 1100, h: 976 },
};
const NEAREST: Partial<Record<BodyStyle, string>> = { sedan: 'hatchback', scooter: 'motorcycle' };

export function VehiclePhoto({ bodyStyle, className, sizes, priority }: { bodyStyle: BodyStyle; className?: string; sizes: string; priority?: boolean }) {
  const p = PHOTOS[bodyStyle] ?? PHOTOS[NEAREST[bodyStyle] ?? 'hatchback'];
  return <Image src={p.src} width={p.w} height={p.h} alt="" className={className} sizes={sizes} priority={priority} draggable={false} />;
}
