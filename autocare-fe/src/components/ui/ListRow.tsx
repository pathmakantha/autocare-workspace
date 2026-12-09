import React from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { space, size } from '@/design/tokens';
import { AppText } from './AppText';
import { IconTile } from './IconTile';
import { Tone } from './Badge';
import { focusRing, InteractionState, webCursor } from './interaction';

export interface ListRowProps {
  icon?: LucideIcon;
  iconTone?: Tone;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  divider?: boolean;
  accessibilityHint?: string;
}

/** One row of a grouped list: icon tile, title + subtitle, trailing badge/amount/chevron. */
export function ListRow({
  icon,
  iconTone,
  title,
  subtitle,
  right,
  chevron,
  onPress,
  onLongPress,
  divider,
  accessibilityHint,
}: ListRowProps) {
  const { c } = useTheme();
  const content = (
    <>
      {icon && <IconTile icon={icon} tone={iconTone} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="bodyStrong" numberOfLines={2}>
          {title}
        </AppText>
        {!!subtitle && (
          <AppText variant="small" color="textMuted" numberOfLines={3}>
            {subtitle}
          </AppText>
        )}
      </View>
      {right}
      {chevron && <ChevronRight size={20} color={c.textMuted} />}
    </>
  );
  const rowStyle: ViewStyle = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[4],
    minHeight: size.touch + space[4],
    paddingVertical: space[3],
    borderBottomWidth: divider ? 1 : 0,
    borderBottomColor: c.border,
  };
  if (!onPress) return <View style={rowStyle}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      onLongPress={onLongPress}
      style={(s) => {
        const state = s as InteractionState;
        return [
          rowStyle,
          (state.pressed || state.hovered) && {
            backgroundColor: c.surfacePressed,
            marginHorizontal: -space[3],
            paddingHorizontal: space[3],
            borderRadius: 12,
          },
          focusRing(state, c, 0),
          webCursor(),
        ];
      }}
    >
      {content}
    </Pressable>
  );
}

/** A Card with zero vertical padding that wraps ListRows with dividers between them. */
export function ListGroup({ children }: { children: React.ReactNode }) {
  const { c } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View
      style={{
        backgroundColor: c.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: c.border,
        paddingHorizontal: space[5],
        paddingVertical: space[2],
      }}
    >
      {items.map((child, i) =>
        React.isValidElement(child)
          ? React.cloneElement(child as React.ReactElement<{ divider?: boolean }>, { divider: i < items.length - 1 })
          : child
      )}
    </View>
  );
}
