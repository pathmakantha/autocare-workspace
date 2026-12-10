import { useWindowDimensions } from 'react-native';
import { Breakpoint, breakpoints } from '@/design/tokens';

export function useBreakpoint(): { bp: Breakpoint; width: number; isMobile: boolean; isDesktop: boolean } {
  const { width } = useWindowDimensions();
  const bp: Breakpoint = width >= breakpoints.desktop ? 'desktop' : width >= breakpoints.tablet ? 'tablet' : 'mobile';
  return { bp, width, isMobile: bp === 'mobile', isDesktop: bp === 'desktop' };
}
