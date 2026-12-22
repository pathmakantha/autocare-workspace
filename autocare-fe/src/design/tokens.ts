/**
 * AutoCare design tokens — the single source of truth for colour, type, spacing,
 * shape, elevation, motion and layout.
 *
 * Everything here is a plain number or string so the same file works unchanged in
 * React Native (iOS/Android) and React Native Web. Components never hard-code a
 * colour or a size: they read a semantic token from `useTheme()` (colours) or import
 * the scale constants below (spacing, radius, type, motion).
 *
 * See docs/design/DESIGN_SYSTEM.md for the reasoning behind each value.
 */

/* ------------------------------------------------------------------ */
/* Brand palette (raw values — use the semantic theme below in UI)     */
/* ------------------------------------------------------------------ */

export const brand = {
  primary: '#123B63',
  deepNavy: '#0B2239',
  activeBlue: '#2563EB',
  warning: '#EA8A24',
  success: '#16865C',
  danger: '#DC3545',
} as const;

/* ------------------------------------------------------------------ */
/* Semantic colour themes                                              */
/* ------------------------------------------------------------------ */

export interface SemanticColors {
  /** App background behind cards. */
  bg: string;
  /** Cards, sheets, inputs. */
  surface: string;
  /** Secondary surfaces: icon tiles, segmented-control track, skeletons. */
  surfaceAlt: string;
  /** Raised surface used for pressed rows and hover. */
  surfacePressed: string;
  text: string;
  textMuted: string;
  /** Lowest-emphasis text (placeholders, disabled). Still ≥ 3:1 on surface. */
  textSubtle: string;
  border: string;
  borderStrong: string;

  /** Filled primary button background. */
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  /** Links, active navigation, icon strokes. Chosen per theme for ≥ 4.5:1 contrast. */
  accent: string;
  /** Tinted background for icon tiles and selected chips. */
  accentSoft: string;

  success: string;
  successSoft: string;
  successText: string;
  warning: string;
  warningSoft: string;
  warningText: string;
  danger: string;
  dangerSoft: string;
  dangerText: string;
  info: string;
  infoSoft: string;
  infoText: string;

  /** Vehicle hero card gradient (top-left → bottom-right). */
  heroStart: string;
  heroEnd: string;
  onHero: string;
  onHeroMuted: string;

  focusRing: string;
  overlay: string;
  skeleton: string;
  shadow: string;

  /** Categorical chart palette, ordered for maximum distinction. */
  chart: readonly [string, string, string, string, string, string];
  chartMuted: string;

  /** Frosted-glass surfaces (see design/glass.ts): translucent fill, light edge, ambient glow behind. */
  glass: string;
  glassStrong: string;
  glassBorder: string;
  ambient: [string, string, string];
}

export const lightTheme: SemanticColors = {
  bg: '#EEF4FB',
  surface: '#FFFFFF',
  surfaceAlt: '#E6EEF9',
  surfacePressed: '#DDE8F7',
  text: '#0F2742',
  textMuted: '#55657A',
  textSubtle: '#7E8DA2',
  border: '#DCE5F1',
  borderStrong: '#C3D2E6',

  primary: brand.activeBlue,
  primaryPressed: '#1D4FD8',
  onPrimary: '#FFFFFF',
  accent: brand.activeBlue,
  accentSoft: '#E3ECFD',

  success: brand.success,
  successSoft: '#E6F4EE',
  successText: '#13734F',
  warning: brand.warning,
  warningSoft: '#FDF1E2',
  warningText: '#A85A0C',
  danger: brand.danger,
  dangerSoft: '#FBE9EB',
  dangerText: '#B52532',
  info: brand.activeBlue,
  infoSoft: '#E8F0FE',
  infoText: '#1D4FC4',

  heroStart: '#1D4F80',
  heroEnd: brand.primary,
  onHero: '#FFFFFF',
  onHeroMuted: '#B9CBE0',

  focusRing: brand.activeBlue,
  overlay: 'rgba(11, 34, 57, 0.48)',
  skeleton: '#E3E9F0',
  shadow: '#0B2239',

  chart: ['#2F74C8', '#16865C', '#EA8A24', '#94A3B8', '#7C5CC4', '#D2475A'],
  chartMuted: '#9EBDE2',

  glass: 'rgba(255, 255, 255, 0.62)',
  glassStrong: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.85)',
  ambient: ['#8FB4F4', '#CFE0F8', '#B4CDF6'],
};

export const darkTheme: SemanticColors = {
  bg: '#0A1424',
  surface: '#152234',
  surfaceAlt: '#1D2D42',
  surfacePressed: '#22354D',
  text: '#F1F5F9',
  textMuted: '#A5B4C7',
  textSubtle: '#7F90A6',
  border: '#2C3C50',
  borderStrong: '#3A4C63',

  primary: brand.activeBlue,
  primaryPressed: '#1D4FC4',
  onPrimary: '#FFFFFF',
  accent: '#6AA6F8',
  accentSoft: '#1D2D42',

  success: '#3FBF8A',
  successSoft: '#123327',
  successText: '#5FD3A1',
  warning: '#F2A44E',
  warningSoft: '#3A2A14',
  warningText: '#F5B76E',
  danger: '#F06A77',
  dangerSoft: '#3B1A20',
  dangerText: '#F58A95',
  info: '#6AA6F8',
  infoSoft: '#16294A',
  infoText: '#8FBCFA',

  heroStart: '#12304F',
  heroEnd: '#245A8C',
  onHero: '#FFFFFF',
  onHeroMuted: '#B9CBE0',

  focusRing: '#6AA6F8',
  overlay: 'rgba(0, 0, 0, 0.6)',
  skeleton: '#22334A',
  shadow: '#000000',

  chart: ['#4C8FE0', '#3FBF8A', '#F2A44E', '#7F90A6', '#9A7FE0', '#F06A77'],
  chartMuted: '#2E4A6E',

  glass: 'rgba(24, 38, 58, 0.55)',
  glassStrong: 'rgba(18, 30, 48, 0.72)',
  glassBorder: 'rgba(148, 178, 214, 0.18)',
  ambient: ['#1E4E8C', '#173E73', '#1B3566'],
};

/* ------------------------------------------------------------------ */
/* Spacing — 4px base                                                  */
/* ------------------------------------------------------------------ */

export const space = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/* ------------------------------------------------------------------ */
/* Shape                                                               */
/* ------------------------------------------------------------------ */

export const radius = {
  xs: 6,
  sm: 8,
  input: 14,
  card: 24,
  lg: 24,
  sheet: 24,
  pill: 999,
} as const;

/* ------------------------------------------------------------------ */
/* Sizing                                                              */
/* ------------------------------------------------------------------ */

export const size = {
  /** WCAG 2.5.5 / Apple HIG minimum. Every pressable is at least this big. */
  touch: 44,
  buttonMd: 48,
  buttonLg: 52,
  input: 52,
  iconTile: 44,
  iconTileLg: 52,
  icon: 22,
  iconSm: 18,
  avatar: 44,
  bottomBar: 64,
  sidebar: 264,
  sidebarRail: 88,
  fab: 56,
  /** Readable line length for forms and single-column content on wide screens. */
  formMaxWidth: 640,
  contentMaxWidth: 1200,
} as const;

/* ------------------------------------------------------------------ */
/* Typography                                                          */
/* ------------------------------------------------------------------ */

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold';

/**
 * The type ramp. Line heights are deliberately generous (≈1.35–1.5×) because Sinhala
 * and Tamil glyphs carry tall vowel signs above and below the line; a Latin-tuned
 * 1.2× line height clips them.
 */
export const typeScale = {
  display: { fontSize: 30, lineHeight: 40, weight: 'bold' as FontWeight, letterSpacing: -0.6 },
  h1: { fontSize: 26, lineHeight: 34, weight: 'bold' as FontWeight, letterSpacing: -0.4 },
  h2: { fontSize: 20, lineHeight: 28, weight: 'bold' as FontWeight, letterSpacing: -0.2 },
  title: { fontSize: 17, lineHeight: 24, weight: 'semibold' as FontWeight, letterSpacing: 0 },
  body: { fontSize: 15, lineHeight: 22, weight: 'regular' as FontWeight, letterSpacing: 0 },
  bodyStrong: { fontSize: 15, lineHeight: 22, weight: 'semibold' as FontWeight, letterSpacing: 0 },
  label: { fontSize: 14, lineHeight: 20, weight: 'semibold' as FontWeight, letterSpacing: 0 },
  small: { fontSize: 14, lineHeight: 20, weight: 'regular' as FontWeight, letterSpacing: 0 },
  caption: { fontSize: 13, lineHeight: 18, weight: 'regular' as FontWeight, letterSpacing: 0 },
  overline: { fontSize: 12, lineHeight: 16, weight: 'semibold' as FontWeight, letterSpacing: 0.6 },
  /** Big numbers: mileage, totals. Tabular so digits don't jitter while counting. */
  metric: { fontSize: 30, lineHeight: 36, weight: 'bold' as FontWeight, letterSpacing: -0.6 },
  metricLg: { fontSize: 36, lineHeight: 42, weight: 'bold' as FontWeight, letterSpacing: -0.8 },
} as const;

export type TypeVariant = keyof typeof typeScale;

/** Variants set in the display face (Latin only; Sinhala and Tamil keep their Noto faces). */
export const DISPLAY_VARIANTS: TypeVariant[] = ['display', 'h1', 'h2', 'metric', 'metricLg'];

/** Desktop bumps headings one notch; body copy stays put. */
export const desktopTypeOverrides: Partial<Record<TypeVariant, { fontSize: number; lineHeight: number }>> = {
  display: { fontSize: 36, lineHeight: 46 },
  h1: { fontSize: 30, lineHeight: 38 },
  h2: { fontSize: 22, lineHeight: 30 },
};

/** Registered font family names (see App.tsx). */
export const fontFiles = {
  latin: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semibold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
  },
  sinhala: {
    regular: 'NotoSansSinhala_400Regular',
    medium: 'NotoSansSinhala_500Medium',
    semibold: 'NotoSansSinhala_600SemiBold',
    bold: 'NotoSansSinhala_700Bold',
  },
  /** Headings and big numbers in English: the same family one step heavier, as on the website. */
  display: {
    regular: 'PlusJakartaSans_500Medium',
    medium: 'PlusJakartaSans_600SemiBold',
    semibold: 'PlusJakartaSans_700Bold',
    bold: 'PlusJakartaSans_800ExtraBold',
  },
  tamil: {
    regular: 'NotoSansTamil_400Regular',
    medium: 'NotoSansTamil_500Medium',
    semibold: 'NotoSansTamil_600SemiBold',
    bold: 'NotoSansTamil_700Bold',
  },
} as const;

/* ------------------------------------------------------------------ */
/* Elevation                                                           */
/* ------------------------------------------------------------------ */

export function elevation(level: 0 | 1 | 2 | 3, colors: SemanticColors, dark: boolean) {
  if (level === 0) return {};
  const table = {
    1: { y: 1, blur: 3, opacity: dark ? 0.3 : 0.05, android: 1 },
    2: { y: 6, blur: 18, opacity: dark ? 0.35 : 0.07, android: 4 },
    3: { y: 14, blur: 32, opacity: dark ? 0.45 : 0.14, android: 10 },
  }[level];
  return {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: table.y },
    shadowOpacity: table.opacity,
    shadowRadius: table.blur,
    elevation: table.android,
  };
}

/* ------------------------------------------------------------------ */
/* Motion                                                              */
/* ------------------------------------------------------------------ */

export const motion = {
  fast: 120,
  base: 200,
  slow: 320,
  /** Pressed-state scale for cards and buttons. Subtle on purpose. */
  pressScale: 0.98,
} as const;

/* ------------------------------------------------------------------ */
/* Layout breakpoints                                                  */
/* ------------------------------------------------------------------ */

export const breakpoints = {
  tablet: 768,
  desktop: 1024,
  wide: 1280,
} as const;

export type Breakpoint = 'mobile' | 'tablet' | 'desktop';
