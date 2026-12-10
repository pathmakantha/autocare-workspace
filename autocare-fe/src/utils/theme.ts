// Legacy theme bridge.
//
// The design tokens now live in src/design/tokens.ts. This file keeps the older
// `ThemeColors` shape (used by the screens that predate the redesign: fuel pass,
// insurance card, emergency contacts, cost analytics, password flows...) and maps
// every legacy key onto the new semantic palette, so those screens pick up the new
// brand colours, contrast fixes and dark theme without being rewritten.
//
// New code should use `useTheme().c` (semantic tokens) and src/components/ui instead.

import { moderateScale } from 'react-native-size-matters';
import { RFValue } from 'react-native-responsive-fontsize';
import { darkTheme, lightTheme, SemanticColors, elevation } from '@/design/tokens';

export interface ThemeColors {
  primary: string;
  primaryBtn: string;
  primaryContainer: string;
  secondary: string;
  success: string;
  warning: string;
  warningTint: string;
  error: string;
  outline: string;
  surface: string;
  surfaceLow: string;
  background: string;
  pageBg: string;
  text: string;
  white: string;
  border: string;
  brandDeep: string;
  onBrand: string;
}

export function legacyColors(c: SemanticColors, dark: boolean): ThemeColors {
  return {
    primary: c.accent,
    primaryBtn: c.primary,
    primaryContainer: dark ? c.surfaceAlt : '#0B2239',
    secondary: c.info,
    success: c.success,
    warning: c.warning,
    warningTint: c.warningSoft,
    error: c.danger,
    outline: c.textMuted,
    surface: c.surface,
    surfaceLow: c.surfaceAlt,
    background: c.bg,
    pageBg: c.bg,
    text: c.text,
    white: '#ffffff',
    border: c.border,
    brandDeep: c.heroStart,
    onBrand: c.onPrimary,
  };
}

export const lightColors: ThemeColors = legacyColors(lightTheme, false);
export const darkColors: ThemeColors = legacyColors(darkTheme, true);

export const spacing = {
  xs: moderateScale(4),
  sm: moderateScale(8),
  md: moderateScale(16),
  lg: moderateScale(24),
  xl: moderateScale(32),
};

export const roundness = {
  sm: moderateScale(8),
  md: moderateScale(12),
  lg: moderateScale(16),
  xl: moderateScale(16),
};

export function shadowsFor(dark: boolean) {
  return { soft: elevation(1, dark ? darkTheme : lightTheme, dark) };
}

export const typography = {
  headline: { fontFamily: 'Inter_700Bold', fontSize: RFValue(28) },
  title: { fontFamily: 'Inter_600SemiBold', fontSize: RFValue(20) },
  body: { fontFamily: 'Inter_400Regular', fontSize: RFValue(14) },
  label: { fontFamily: 'Inter_500Medium', fontSize: RFValue(12) },
  caption: { fontFamily: 'Inter_400Regular', fontSize: RFValue(11) },
};
