import { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useAppSelector } from '@/redux/hooks';
import { darkTheme, lightTheme } from '@/design/tokens';
import { legacyColors, shadowsFor } from '@/utils/theme';

/** Set to true around content that sits on a dark panel in either theme. */
export const OnDarkPanel = createContext(false);

/** Resolves light / dark / system into the effective scheme. */
export function useIsDark() {
  const mode = useAppSelector((s) => s.settings.themeMode);
  const system = useColorScheme();
  return useContext(OnDarkPanel) || mode === 'dark' || (mode === 'system' && system === 'dark');
}

/**
 * `c` is the semantic palette every new component uses. `colors` and `shadows` are the
 * legacy shape kept for screens that predate the redesign.
 */
export function useTheme() {
  const dark = useIsDark();
  return useMemo(() => {
    const c = dark ? darkTheme : lightTheme;
    return { c, colors: legacyColors(c, dark), shadows: shadowsFor(dark), dark };
  }, [dark]);
}
