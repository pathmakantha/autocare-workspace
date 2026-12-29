import { glass } from '@/design/glass';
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
  /** Status or amount. Sits beside the title when both fit, otherwise on its own line, so the subtitle keeps the full width. */
  trailing?: React.ReactNode;
  chevron?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  divider?: boolean;
  accessibilityHint?: string;
}

/** A title with a status or amount that drops below it when the two don't fit side by side. */
export function TitleRow({ children, trailing }: { children: React.ReactNode; trailing?: React.ReactNode }) {
  if (!trailing) return <>{children}</>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space[2], rowGap: space[1], marginBottom: space[1] }}>
      <View style={{ flexShrink: 1, maxWidth: '100%' }}>{children}</View>
      {trailing}
    </View>
  );
}

/** One row of a grouped list: icon tile, title + subtitle, trailing badge/amount/chevron. */
export function ListRow({
  icon,
  iconTone,
  title,
  subtitle,
  right,
  trailing,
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
        <TitleRow trailing={trailing}>
          <AppText variant="bodyStrong">
            {title}
          </AppText>
        </TitleRow>
        {!!subtitle && (
          <AppText variant="small" color="textMuted">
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
        borderRadius: 16,
        borderWidth: 1,
        ...glass(c),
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
