import React from 'react';
import { View } from 'react-native';
import { space } from '@/design/tokens';
import { AppText } from './AppText';
import { LinkButton } from './Button';

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  flush,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Drop the top margin when a parent `gap` already separates the sections. */
  flush?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: flush ? 0 : space[6],
        marginBottom: space[2],
        columnGap: space[3],
        minHeight: 44,
      }}
    >
      <AppText variant="h2" accessibilityRole="header" style={{ flexShrink: 1, maxWidth: '100%' }}>
        {title}
      </AppText>
      {actionLabel && onAction && <LinkButton label={actionLabel} onPress={onAction} />}
    </View>
  );
}
