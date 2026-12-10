import React from 'react';
import { View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, size } from '@/design/tokens';
import { Tone, useToneColors } from './Badge';

/** Rounded square holding a line icon — the leading element of list rows and cards. */
export function IconTile({ icon: Icon, tone, large }: { icon: LucideIcon; tone?: Tone; large?: boolean }) {
  const { c } = useTheme();
  const toneColors = useToneColors(tone ?? 'neutral');
  const dim = large ? size.iconTileLg : size.iconTile;
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: dim,
        height: dim,
        borderRadius: radius.input,
        backgroundColor: tone ? toneColors.bg : c.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon size={size.icon} color={tone ? toneColors.fg : c.accent} strokeWidth={1.9} />
    </View>
  );
}
