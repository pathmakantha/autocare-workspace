import { useSvgId } from '@/design/svgId';
import React, { useState } from 'react';
import { LayoutChangeEvent, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/hooks/useTheme';
import { space } from '@/design/tokens';
import { AppText } from './AppText';

function useWidth(initial = 300) {
  const [w, setW] = useState(initial);
  const onLayout = (e: LayoutChangeEvent) => setW(Math.max(120, Math.round(e.nativeEvent.layout.width)));
  return [w, onLayout] as const;
}

/**
 * Area line chart. Charts are decorative to assistive tech; every chart is given an
 * `accessibilityLabel` summary by its caller (first/last values, totals) instead.
 */
export function AreaChart({
  values,
  height = 140,
  accessibilityLabel,
}: {
  values: number[];
  height?: number;
  accessibilityLabel: string;
}) {
  const { c } = useTheme();
  const areaFillId = useSvgId('areaFill');
  const [width, onLayout] = useWidth();
  const pad = 8;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xs = (i: number) => pad + (i * (width - pad * 2)) / Math.max(1, values.length - 1);
  const ys = (v: number) => pad + (height - pad * 2) * (1 - (v - min) / span) * 0.85 + (height - pad * 2) * 0.1;
  const line = values.map((v, i) => `${i === 0 ? 'M' : 'L'}${xs(i).toFixed(1)},${ys(v).toFixed(1)}`).join(' ');
  const area = `${line} L${xs(values.length - 1)},${height - pad} L${xs(0)},${height - pad} Z`;
  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={areaFillId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.chart[0]} stopOpacity={0.22} />
            <Stop offset="1" stopColor={c.chart[0]} stopOpacity={0.04} />
          </LinearGradient>
        </Defs>
        {[0.25, 0.5, 0.75].map((f) => (
          <Line
            key={f}
            x1={pad}
            x2={width - pad}
            y1={pad + (height - pad * 2) * f}
            y2={pad + (height - pad * 2) * f}
            stroke={c.border}
            strokeDasharray="5 5"
            strokeWidth={1}
          />
        ))}
        {values.length > 1 && <Path d={area} fill={`url(#${areaFillId})`} />}
        <Path d={line} stroke={c.chart[0]} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        {values.map((v, i) => (
          <Circle key={i} cx={xs(i)} cy={ys(v)} r={i === values.length - 1 ? 5 : 3} fill={c.surface} stroke={c.chart[0]} strokeWidth={2} />
        ))}
      </Svg>
    </View>
  );
}

export function BarChart({
  data,
  highlightIndex,
  height = 180,
  accessibilityLabel,
  onSelect,
}: {
  data: { label: string; value: number }[];
  highlightIndex?: number;
  height?: number;
  accessibilityLabel: string;
  onSelect?: (index: number) => void;
}) {
  const { c } = useTheme();
  const [width, onLayout] = useWidth();
  const max = Math.max(1, ...data.map((d) => d.value));
  // Many bars on a narrow screen: thinner gaps, and only every second label (the last one always).
  const dense = (width - 12 * (data.length - 1)) / Math.max(1, data.length) < 18;
  const gap = dense ? 4 : 12;
  const barW = Math.max(dense ? 4 : 12, (width - gap * (data.length - 1)) / Math.max(1, data.length));
  const chartH = height - 28;
  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <Svg width={width} height={chartH}>
        <Line x1={0} x2={width} y1={chartH - 1} y2={chartH - 1} stroke={c.border} strokeWidth={1} />
        {data.map((d, i) => {
          const h = d.value > 0 ? Math.max(6, (d.value / max) * (chartH - 8)) : 2;
          return (
            <Rect
              key={d.label + i}
              x={i * (barW + gap)}
              y={chartH - h}
              width={barW}
              height={h}
              rx={6}
              fill={i === highlightIndex ? c.chart[0] : c.chartMuted}
              onPress={onSelect ? () => onSelect(i) : undefined}
            />
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', gap }}>
        {data.map((d, i) => (
          <AppText
            key={d.label + i}
            maxFontSizeMultiplier={1.15}
            variant="caption"
            color={i === highlightIndex ? 'text' : 'textMuted'}
            weight={i === highlightIndex ? 'semibold' : 'regular'}
            align="center"
            style={dense
              ? ({ width: barW, marginTop: space[1], overflow: 'visible', textOverflow: 'clip' } as object)
              : { width: barW + gap * 3, marginHorizontal: -gap * 1.5, marginTop: space[1] }}
            numberOfLines={dense ? undefined : 1}
          >
            {dense && (data.length - 1 - i) % 2 ? '' : d.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}

export function DonutChart({
  segments,
  centerLabel,
  size = 180,
  accessibilityLabel,
}: {
  segments: { value: number; color: string }[];
  centerLabel: string;
  size?: number;
  accessibilityLabel: string;
}) {
  const { c } = useTheme();
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = size / 2 - 14;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceAlt} strokeWidth={26} fill="none" />
          {total > 0 &&
            segments.map((s, i) => {
              const len = (s.value / total) * circ;
              const el = (
                <Circle
                  key={i}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={26}
                  fill="none"
                  strokeDasharray={`${len} ${circ - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return el;
            })}
        </G>
      </Svg>
      <AppText variant="bodyStrong" align="center" style={{ maxWidth: size - 70 }} numberOfLines={2}>
        {centerLabel}
      </AppText>
    </View>
  );
}
