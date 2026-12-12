import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius } from '@/design/tokens';

/** trackColor: pass a translucent one on dark (hero) surfaces, where the default track is too close to a white fill. */
export function ProgressBar({ value, color, label, trackColor }: { value: number; color?: string; label?: string; trackColor?: string }) {
  const { c } = useTheme();
  const pct = Math.max(0, Math.min(100, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: trackColor ?? c.surfaceAlt, overflow: 'hidden' }}
    >
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: radius.pill, backgroundColor: color ?? c.primary }} />
    </View>
  );
}
