import React from 'react';
import { Pressable, StyleProp, View, ViewProps, ViewStyle } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { elevation, radius, space, motion } from '@/design/tokens';
import { focusRing, InteractionState, webCursor } from './interaction';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export interface CardProps extends ViewProps {
  padding?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  /** Flat cards sit on the background with a hairline border only. */
  flat?: boolean;
}

export function Card({ padding = space[5], onPress, style, children, flat, accessibilityLabel, ...rest }: CardProps) {
  const { c, dark } = useTheme();
  const reduced = useReducedMotion();
  const base: ViewStyle = {
    backgroundColor: c.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: c.border,
    padding,
    ...(flat ? {} : elevation(1, c, dark)),
  };
  if (!onPress) {
    return (
      <View style={[base, style]} {...rest}>
        {children}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={(s) => {
        const state = s as InteractionState;
        return [
          base,
          state.hovered && { borderColor: c.borderStrong, ...elevation(2, c, dark) },
          { transform: [{ scale: state.pressed && !reduced ? motion.pressScale : 1 }] },
          focusRing(state, c),
          webCursor(),
          style,
        ];
      }}
      {...rest}
    >
      {children}
    </Pressable>
  );
}
