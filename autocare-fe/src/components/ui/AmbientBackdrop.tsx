import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/hooks/useTheme';
import { useSvgId } from '@/design/svgId';

/**
 * Soft, static colour glows behind the page, so the frosted-glass cards have something
 * to blur. Decorative only: no motion, hidden from assistive tech, ignores touches.
 */
export function AmbientBackdrop() {
  const { c, dark } = useTheme();
  const ids = [useSvgId('amb'), useSvgId('amb'), useSvgId('amb')];
  if (Platform.OS !== 'web') return null;
  const blobs = [
    { cx: '12%', cy: '6%', r: '55%' },
    { cx: '92%', cy: '30%', r: '50%' },
    { cx: '30%', cy: '95%', r: '60%' },
  ];
  const peak = dark ? 0.55 : 0.6;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} {...({ 'aria-hidden': true } as object)}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          {blobs.map((b, i) => (
            <RadialGradient key={i} id={ids[i]} cx={b.cx} cy={b.cy} r={b.r} gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor={c.ambient[i]} stopOpacity={peak} />
              <Stop offset="1" stopColor={c.ambient[i]} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {ids.map((id) => (
          <Rect key={id} x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        ))}
      </Svg>
    </View>
  );
}
