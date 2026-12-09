import { Platform, ViewStyle } from 'react-native';
import { SemanticColors } from '@/design/tokens';

/** react-native-web adds `hovered` and `focused` to Pressable's state. */
export type InteractionState = { pressed: boolean; hovered?: boolean; focused?: boolean };

// Like CSS :focus-visible: show the ring after keyboard use, not after a mouse or touch press.
let keyboardModality = false;
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    if (!e.metaKey && !e.altKey && !e.ctrlKey) keyboardModality = true;
  }, true);
  const pointer = () => {
    keyboardModality = false;
  };
  window.addEventListener('pointerdown', pointer, true);
  window.addEventListener('mousedown', pointer, true);
}

/** A visible keyboard focus ring on web; native platforms draw their own. */
export function focusRing(state: InteractionState, c: SemanticColors, offset = 2): ViewStyle {
  if (Platform.OS !== 'web' || !state.focused || !keyboardModality) return {};
  return {
    // react-native-web understands CSS outline properties.
    outlineStyle: 'solid',
    outlineWidth: 2,
    outlineColor: c.focusRing,
    outlineOffset: offset,
  } as unknown as ViewStyle;
}

export const webCursor = (enabled = true): ViewStyle =>
  (Platform.OS === 'web' ? { cursor: enabled ? 'pointer' : 'not-allowed' } : {}) as unknown as ViewStyle;
