import React from 'react';
import { View } from 'react-native';
import { space } from '@/design/tokens';
import { AppText } from './AppText';
import { LinkButton } from './Button';

export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: space[6],
        marginBottom: space[2],
        gap: space[3],
        minHeight: 44,
      }}
    >
      <AppText variant="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>
        {title}
      </AppText>
      {actionLabel && onAction && <LinkButton label={actionLabel} onPress={onAction} />}
    </View>
  );
}
