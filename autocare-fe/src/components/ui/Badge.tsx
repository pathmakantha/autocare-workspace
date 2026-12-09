import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, space } from '@/design/tokens';
import { AppText } from './AppText';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export function useToneColors(tone: Tone) {
  const { c } = useTheme();
  return {
    success: { bg: c.successSoft, fg: c.successText, solid: c.success },
    warning: { bg: c.warningSoft, fg: c.warningText, solid: c.warning },
    danger: { bg: c.dangerSoft, fg: c.dangerText, solid: c.danger },
    info: { bg: c.infoSoft, fg: c.infoText, solid: c.info },
    neutral: { bg: c.surfaceAlt, fg: c.textMuted, solid: c.textMuted },
  }[tone];
}

/** Status pill ("15 days", "Due soon", "Valid"). Colour is never the only signal: it always has text. */
export function Badge({ label, tone = 'neutral', onHero }: { label: string; tone?: Tone; onHero?: boolean }) {
  const t = useToneColors(tone);
  return (
    <View
      style={{
        backgroundColor: onHero ? '#E6F4EE' : t.bg,
        borderRadius: radius.sm,
        paddingHorizontal: space[3],
        paddingVertical: space[1],
        alignSelf: 'flex-start',
      }}
    >
      <AppText variant="label" color={onHero ? '#13734F' : t.fg} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}
