import { Platform, ViewStyle } from 'react-native';
import type { SemanticColors } from './tokens';

/**
 * Frosted-glass surface. On web the browser blurs whatever sits behind (the ambient
 * backdrop); native has no blur without an extra module, so it uses the plain surface
 * colour there and keeps text contrast exactly as before.
 */
export function glass(c: SemanticColors, strength: 'normal' | 'strong' = 'normal'): ViewStyle {
  if (Platform.OS !== 'web') return { backgroundColor: c.surface, borderColor: c.border };
  return {
    backgroundColor: strength === 'strong' ? c.glassStrong : c.glass,
    borderColor: c.glassBorder,
    // react-native-web passes these through to CSS.
    ...({
      backdropFilter: `blur(${strength === 'strong' ? 24 : 18}px) saturate(160%)`,
      WebkitBackdropFilter: `blur(${strength === 'strong' ? 24 : 18}px) saturate(160%)`,
    } as object),
  };
}
