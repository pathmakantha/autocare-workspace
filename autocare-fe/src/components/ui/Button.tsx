import React from 'react';
import { ActivityIndicator, Pressable, PressableProps, StyleProp, View, ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { radius, size, space, motion } from '@/design/tokens';
import { AppText } from './AppText';
import { focusRing, InteractionState, webCursor } from './interaction';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  icon?: LucideIcon;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  variant = 'primary',
  size: sz = 'lg',
  icon: Icon,
  loading,
  disabled,
  fullWidth = true,
  style,
  ...rest
}: ButtonProps) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const isDisabled = disabled || loading;

  const palette = {
    primary: { bg: c.primary, bgPressed: c.primaryPressed, fg: c.onPrimary, border: c.primary },
    secondary: { bg: c.surface, bgPressed: c.surfaceAlt, fg: c.text, border: c.border },
    ghost: { bg: 'transparent', bgPressed: c.surfaceAlt, fg: c.accent, border: 'transparent' },
    danger: { bg: c.danger, bgPressed: c.dangerText, fg: '#FFFFFF', border: c.danger },
    dangerGhost: { bg: 'transparent', bgPressed: c.dangerSoft, fg: c.dangerText, border: c.border },
  }[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      style={(s) => {
        const state = s as InteractionState;
        const active = state.pressed || state.hovered;
        return [
          {
            minHeight: sz === 'lg' ? size.buttonLg : size.buttonMd,
            paddingHorizontal: space[5],
            paddingVertical: space[2],
            borderRadius: radius.input,
            borderWidth: 1,
            borderColor: palette.border,
            backgroundColor: active && !isDisabled ? palette.bgPressed : palette.bg,
            alignItems: 'center',
            justifyContent: 'center',
            alignSelf: fullWidth ? 'stretch' : 'flex-start',
            opacity: isDisabled && !loading ? 0.5 : 1,
            transform: [{ scale: state.pressed && !reduced ? motion.pressScale : 1 }],
          } as ViewStyle,
          focusRing(state, c),
          webCursor(!isDisabled),
          style,
        ];
      }}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} accessibilityLabel={label} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          {Icon && <Icon size={20} color={palette.fg} strokeWidth={2.2} style={{ flexShrink: 0 }} />}
          <AppText variant="bodyStrong" color={palette.fg} numberOfLines={3} align="center">
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

/** Square 44×44 icon-only button with an accessible label. */
export function IconButton({
  icon: Icon,
  label,
  onPress,
  tone = 'default',
  filled,
  style,
}: {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  tone?: 'default' | 'onHero' | 'danger';
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const color = tone === 'onHero' ? c.onHero : tone === 'danger' ? c.dangerText : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={(s) => {
        const state = s as InteractionState;
        return [
          {
            width: size.touch,
            height: size.touch,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor:
              state.pressed || state.hovered
                ? tone === 'onHero'
                  ? 'rgba(255,255,255,0.16)'
                  : c.surfaceAlt
                : filled
                  ? c.surfaceAlt
                  : 'transparent',
          } as ViewStyle,
          focusRing(state, c),
          webCursor(),
          style,
        ];
      }}
    >
      <Icon size={size.icon} color={color} strokeWidth={2} />
    </Pressable>
  );
}

/** Inline text link ("View all", "Open wallet") with a 44px tall hit area. */
export function LinkButton({ label, onPress, color }: { label: string; onPress: () => void; color?: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={(s) => [
        { minHeight: size.touch, justifyContent: 'center', paddingHorizontal: space[1] } as ViewStyle,
        focusRing(s as InteractionState, c),
        webCursor(),
        { opacity: (s as InteractionState).pressed ? 0.6 : 1 },
      ]}
    >
      <AppText variant="label" color={color ?? c.accent}>
        {label}
      </AppText>
    </Pressable>
  );
}
