import { Platform } from 'react-native';
import type { Lang } from '@/i18n/translations';
import { fontFiles, FontWeight } from './tokens';

/**
 * Picks the font family for a weight in the active language.
 *
 * Web: a CSS fallback stack, so a Sinhala or Tamil word inside an English sentence (or
 * a vehicle plate inside a Sinhala sentence) still renders in a matching typeface.
 *
 * Native: one family per text node. Noto Sans Sinhala and Noto Sans Tamil both carry
 * Latin glyphs, so the script font is used for the whole string in those languages.
 */
export function fontFamily(weight: FontWeight, lang: Lang, display = false): string {
  if (Platform.OS === 'web') {
    const order =
      lang === 'si'
        ? [fontFiles.sinhala, fontFiles.latin, fontFiles.tamil]
        : lang === 'ta'
          ? [fontFiles.tamil, fontFiles.latin, fontFiles.sinhala]
          : display
            ? [fontFiles.display, fontFiles.latin, fontFiles.sinhala, fontFiles.tamil]
            : [fontFiles.latin, fontFiles.sinhala, fontFiles.tamil];
    return [...order.map((f) => f[weight]), 'system-ui', 'sans-serif'].join(', ');
  }
  if (lang === 'si') return fontFiles.sinhala[weight];
  if (lang === 'ta') return fontFiles.tamil[weight];
  return (display ? fontFiles.display : fontFiles.latin)[weight];
}
