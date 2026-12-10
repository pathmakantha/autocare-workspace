import Image from 'next/image';
import type { Dict, Locale } from '@/i18n';

export type Screen = keyof Dict['screens']['alt'];

/**
 * A real AutoCare screen (captured from the app with example data) in a phone frame.
 * Images live in public/screens/<lang>/<screen>.jpg, at 780×1688 (a 390 pt phone at 2×).
 */
export function Phone({
  t,
  lang,
  screen,
  className = '',
  priority = false,
  sizes = '(max-width: 1023px) 70vw, 340px',
  decorative = false,
  bare = false,
}: {
  t: Dict;
  lang: Locale;
  screen: Screen;
  className?: string;
  priority?: boolean;
  sizes?: string;
  decorative?: boolean;
  /** Only the screen image, for use inside a frame that already exists. */
  bare?: boolean;
}) {
  const img = (
    <Image
      src={`/screens/${lang}/${screen}.jpg`}
      alt={decorative ? '' : t.screens.alt[screen]}
      width={780}
      height={1688}
      sizes={sizes}
      priority={priority}
      className="phone-img"
    />
  );
  if (bare) return img;
  return (
    <div className={`phone ${className}`} aria-hidden={decorative || undefined}>
      <div className="phone-screen">
        {img}
      </div>
      <span className="phone-island" aria-hidden />
    </div>
  );
}
