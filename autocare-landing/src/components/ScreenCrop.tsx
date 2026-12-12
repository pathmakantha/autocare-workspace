import Image from 'next/image';
import type { Locale } from '@/i18n';
import type { Screen } from './Phone';

export type Crop = { x: number; y: number; w: number; h: number };

/**
 * A part of a real app screen, cut out and shown on its own (decorative: the text
 * around it says what it shows). The crop is in image pixels of the 780 × 1688 capture.
 */
export function ScreenCrop({ lang, screen, crop, className = '', sizes = '480px' }: { lang: Locale; screen: Screen; crop: Crop; className?: string; sizes?: string }) {
  return (
    <div
      className={`crop ${className}`}
      aria-hidden
      style={{
        aspectRatio: `${crop.w} / ${crop.h}`,
        ['--lw' as string]: `${(780 / crop.w) * 100}%`,
        ['--lx' as string]: `${(-crop.x / crop.w) * 100}%`,
        ['--ly' as string]: `${(-crop.y / crop.h) * 100}%`,
      }}
    >
      <Image src={`/screens/${lang}/${screen}.jpg`} alt="" width={780} height={1688} sizes={sizes} />
    </div>
  );
}
