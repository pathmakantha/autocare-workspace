import React from 'react';
import { Pressable, View, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, space, elevation } from '@/design/tokens';
import { AppText } from './AppText';
import { focusRing, InteractionState, webCursor } from './interaction';

export interface Segment<T extends string> {
  value: T;
  label: string;
}

/** Tabs-style switcher. Exposed to assistive tech as a tab list. */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (v: T) => void;
  accessibilityLabel?: string;
}) {
  const { c, dark } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={{
        flexDirection: 'row',
        backgroundColor: c.surfaceAlt,
        borderRadius: radius.card,
        padding: space[1],
        gap: space[1],
      }}
    >
      {segments.map((s) => {
        const selected = s.value === value;
        return (
          <Pressable
            key={s.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(s.value)}
            style={(st) => {
              const state = st as InteractionState;
              return [
                {
                  flex: 1,
                  minHeight: 44,
                  borderRadius: radius.input,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: space[2],
                  paddingVertical: space[1],
                  backgroundColor: selected ? c.surface : state.hovered ? c.surfacePressed : 'transparent',
                  ...(selected ? elevation(1, c, dark) : {}),
                } as ViewStyle,
                focusRing(state, c, 0),
                webCursor(),
              ];
            }}
          >
            <AppText variant="label" color={selected ? 'text' : 'textMuted'} align="center">
              {s.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
