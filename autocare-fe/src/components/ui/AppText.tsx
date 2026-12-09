import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { useAppSelector } from '@/redux/hooks';
import { useTheme } from '@/hooks/useTheme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { DISPLAY_VARIANTS, desktopTypeOverrides, FontWeight, SemanticColors, typeScale, TypeVariant } from '@/design/tokens';
import { fontFamily } from '@/design/typography';

type ColorToken = {
  [K in keyof SemanticColors]: SemanticColors[K] extends string ? K : never;
}[keyof SemanticColors];

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  /** A semantic colour token (preferred) or a raw colour string. */
  color?: ColorToken | (string & {});
  weight?: FontWeight;
  align?: TextStyle['textAlign'];
  tabular?: boolean;
}

/**
 * The only text primitive the redesigned UI uses. It resolves the type ramp, the
 * language-aware font stack and the theme colour, and it caps OS font scaling at 1.6×
 * so very large accessibility sizes enlarge text without breaking every layout.
 */
export function AppText({
  variant = 'body',
  color = 'text',
  weight,
  align,
  tabular,
  style,
  maxFontSizeMultiplier = 1.6,
  ...rest
}: AppTextProps) {
  const { c } = useTheme();
  const lang = useAppSelector((s) => s.settings.language);
  const { isDesktop } = useBreakpoint();
  const base = typeScale[variant];
  const override = isDesktop ? desktopTypeOverrides[variant] : undefined;
  const resolvedColor = (c as unknown as Record<string, string>)[color as string] ?? color;
  // Sinhala/Tamil glyphs are taller; tightened Latin letter-spacing hurts them.
  const scriptLang = lang === 'si' || lang === 'ta';

  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      style={[
        {
          fontFamily: fontFamily(weight ?? base.weight, lang, DISPLAY_VARIANTS.includes(variant)),
          fontSize: override?.fontSize ?? base.fontSize,
          lineHeight: (override?.lineHeight ?? base.lineHeight) + (scriptLang ? 4 : 0),
          letterSpacing: scriptLang ? 0 : base.letterSpacing,
          color: resolvedColor,
          textAlign: align,
          fontVariant: tabular ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
      {...rest}
    />
  );
}
