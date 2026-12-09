import { useSvgId } from '@/design/svgId';
import React, { useState } from 'react';
import { LayoutChangeEvent, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/hooks/useTheme';
import { elevation, radius, space } from '@/design/tokens';

/** The navy diagonal-gradient panel used by the hero cards. One subtle gradient, no motion. */
export function HeroSurface({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const id = useSvgId('heroSurface');
  const { c, dark } = useTheme();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  return (
    <View
      onLayout={onLayout}
      style={[{ borderRadius: radius.lg + 4, overflow: 'hidden', padding: space[6], backgroundColor: c.heroStart, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', ...elevation(2, c, dark) }, style]}
    >
      {box.w > 0 && (
        <Svg width={box.w} height={box.h} style={{ position: 'absolute', top: 0, left: 0 }}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={c.heroStart} />
              <Stop offset="1" stopColor={c.heroEnd} />
            </LinearGradient>
            <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0.6" y2="0.6">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.12} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={box.w} height={box.h} fill={`url(#${id})`} />
          {/* Glass sheen: a faint light wash across the top-left corner. */}
          <Rect x={0} y={0} width={box.w} height={box.h} fill={`url(#${id}s)`} />
        </Svg>
      )}
      {children}
    </View>
  );
}
