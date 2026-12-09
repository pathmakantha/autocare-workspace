import React, { useEffect, useRef } from 'react';
import { Animated, View, ViewStyle, StyleProp } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { CloudOff, TriangleAlert } from 'lucide-react-native';
import { useTheme } from '@/hooks/useTheme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useUi } from '@/hooks/useUi';
import { radius, space } from '@/design/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconTile } from './IconTile';

/** Pulsing placeholder block. Static under reduced motion. */
export function Skeleton({ width = '100%', height = 16, rounded = 8, style }: { width?: number | `${number}%`; height?: number; rounded?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0.6)).current;
  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: rounded, backgroundColor: c.skeleton, opacity }, style]}
    />
  );
}

/** Skeleton for a grouped list card. */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  const { c } = useTheme();
  const t = useUi();
  return (
    <View
      accessibilityLabel={t.loading}
      accessibilityRole="progressbar"
      style={{ backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.border, padding: space[5], gap: space[5] }}
    >
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space[4] }}>
          <Skeleton width={44} height={44} rounded={12} />
          <View style={{ flex: 1, gap: space[2] }}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="40%" height={12} />
          </View>
          <Skeleton width={56} height={24} rounded={8} />
        </View>
      ))}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  actionLabel,
  onAction,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        backgroundColor: c.surface,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: c.border,
        borderStyle: 'dashed',
        padding: compact ? space[5] : space[8],
        gap: space[3],
      }}
    >
      <IconTile icon={icon} large />
      <AppText variant="title" align="center">
        {title}
      </AppText>
      {body && (
        <AppText variant="small" color="textMuted" align="center" style={{ maxWidth: 360 }}>
          {body}
        </AppText>
      )}
      {actionLabel && onAction && (
        <View style={{ marginTop: space[2], alignSelf: 'stretch', alignItems: 'center' }}>
          <Button label={actionLabel} onPress={onAction} fullWidth={false} size="md" />
        </View>
      )}
    </View>
  );
}

export function ErrorState({
  title,
  body,
  onRetry,
  unavailable,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
  /** The server does not have this endpoint yet (404) — retrying will not help. */
  unavailable?: boolean;
}) {
  const { c } = useTheme();
  const t = useUi();
  return (
    <View
      accessibilityRole="alert"
      style={{
        alignItems: 'center',
        backgroundColor: c.surface,
        borderRadius: radius.card,
        borderWidth: 1,
        borderColor: c.border,
        padding: space[6],
        gap: space[3],
      }}
    >
      <IconTile icon={unavailable ? CloudOff : TriangleAlert} tone={unavailable ? 'neutral' : 'danger'} large />
      <AppText variant="title" align="center">
        {title ?? (unavailable ? t.featureUnavailableTitle : t.errorTitle)}
      </AppText>
      <AppText variant="small" color="textMuted" align="center" style={{ maxWidth: 360 }}>
        {body ?? (unavailable ? t.featureUnavailableBody : t.errorBody)}
      </AppText>
      {onRetry && !unavailable && <Button label={t.retry} onPress={onRetry} variant="secondary" fullWidth={false} size="md" />}
    </View>
  );
}
