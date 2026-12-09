import { useSvgId } from '@/design/svgId';
import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { VehicleCategory } from '@/utils/vehicle';

/**
 * Side-profile illustrations drawn for AutoCare (no third-party artwork). One shared
 * silver body gradient keeps the three categories visually consistent on the navy hero.
 */
// Decorative: hidden from screen readers. On web the native props would leak onto the DOM.
const hidden = Platform.OS === 'web' ? ({ 'aria-hidden': true } as object) : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };

export function VehicleIllustration({ category, width: requested = 300 }: { category: VehicleCategory; width?: number }) {
  // Parents size this from measured layout, which reads 0 (or less) before the first pass.
  const width = Math.max(0, requested);
  const height = width * 0.42;
  const ids = { bodyId: useSvgId('body'), glassId: useSvgId('glass') };
  const { bodyId, glassId } = ids;
  return (
    <Svg width={width} height={height} viewBox="0 0 300 126" {...hidden}>
      <Defs>
        <LinearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E6ECF2" />
          <Stop offset="0.55" stopColor="#AEBBCB" />
          <Stop offset="1" stopColor="#7D8DA2" />
        </LinearGradient>
        <LinearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#2A3F58" />
          <Stop offset="1" stopColor="#1A2A3D" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="150" cy="116" rx="132" ry="7" fill="#06121F" opacity={0.35} />
      {category === 'MOTORCYCLE' ? <Motorcycle {...ids} /> : category === 'THREE_WHEELER' ? <ThreeWheeler {...ids} /> : category === 'VAN' ? <Van {...ids} /> : <Sedan {...ids} />}
    </Svg>
  );
}

function Wheel({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill="#16212E" stroke="#5B6B80" strokeWidth={3} />
      <Circle cx={cx} cy={cy} r={r * 0.55} fill="#3A4A5E" />
      <Circle cx={cx} cy={cy} r={r * 0.4} fill="#C9D3DE" />
    </G>
  );
}

function Sedan({ bodyId, glassId }: { bodyId: string; glassId: string }) {
  return (
    <G>
      <Path
        d="M22 92 L30 70 Q34 64 44 62 L96 52 L128 30 Q136 25 150 25 L190 25 Q204 25 214 33 L240 54 L272 62 Q282 65 284 74 L286 92 Q286 98 280 98 L28 98 Q22 98 22 92 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Path d="M104 54 L132 34 Q138 30 146 30 L160 30 L160 56 Z" fill={`url(#${glassId})`} />
      <Path d="M168 30 L190 30 Q200 30 207 36 L230 56 L168 56 Z" fill={`url(#${glassId})`} />
      <Path d="M164 30 L164 92" stroke="#8C9AAD" strokeWidth={1} />
      <Path d="M30 72 L54 68 L48 78 L28 80 Z" fill="#F4F8FC" />
      <Path d="M262 64 L282 70 L284 80 L262 74 Z" fill="#F4F8FC" />
      <Wheel cx={78} cy={96} r={19} />
      <Wheel cx={226} cy={96} r={19} />
    </G>
  );
}

function Van({ bodyId, glassId }: { bodyId: string; glassId: string }) {
  return (
    <G>
      <Path
        d="M26 94 L28 48 Q30 30 50 28 L210 26 Q236 26 250 44 L278 70 Q284 76 284 84 L284 94 Q284 100 278 100 L32 100 Q26 100 26 94 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Rect x="44" y="38" width="56" height="26" rx="5" fill={`url(#${glassId})`} />
      <Rect x="108" y="38" width="56" height="26" rx="5" fill={`url(#${glassId})`} />
      <Path d="M172 38 L212 38 Q228 38 238 50 L254 66 L172 66 Z" fill={`url(#${glassId})`} />
      <Path d="M266 74 L282 78 L282 86 L266 82 Z" fill="#F4F8FC" />
      <Wheel cx={76} cy={98} r={18} />
      <Wheel cx={232} cy={98} r={18} />
    </G>
  );
}

function Motorcycle({ bodyId, glassId }: { bodyId: string; glassId: string }) {
  return (
    <G>
      <Wheel cx={70} cy={92} r={24} />
      <Wheel cx={230} cy={92} r={24} />
      <Path d="M70 92 L118 60 L168 60 L200 54 L230 92" stroke="#7D8DA2" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Path d="M108 62 Q124 40 156 44 L186 48 Q196 50 192 60 L168 72 L122 74 Z" fill={`url(#${bodyId})`} stroke="#E8EEF5" strokeWidth={1.2} />
      <Path d="M120 50 Q132 38 152 40 L150 52 L122 56 Z" fill="#2A3F58" />
      <Path d="M196 52 L214 26 L226 24" stroke="#C9D3DE" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M220 30 L236 34" stroke="#F4F8FC" strokeWidth={6} strokeLinecap="round" />
      <Path d="M126 78 L170 78 L176 90 L132 92 Z" fill="#4A5A6E" />
    </G>
  );
}

function ThreeWheeler({ bodyId, glassId }: { bodyId: string; glassId: string }) {
  return (
    <G>
      <Path
        d="M40 96 L44 52 Q48 22 86 18 L196 18 Q214 18 216 34 L218 62 L262 70 Q276 74 276 88 L276 96 Q276 102 270 102 L46 102 Q40 102 40 96 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Path d="M58 52 Q62 30 88 28 L120 28 L120 66 L58 66 Z" fill={`url(#${glassId})`} />
      <Path d="M128 28 L196 28 Q206 28 207 38 L208 66 L128 66 Z" fill="#2A3F58" opacity={0.85} />
      <Path d="M216 64 L262 72" stroke="#C9D3DE" strokeWidth={3} />
      <Path d="M264 76 L276 80 L276 88 L264 86 Z" fill="#F4F8FC" />
      <Rect x="40" y="84" width="236" height="6" fill="#16212E" opacity={0.25} />
      <Wheel cx={88} cy={100} r={16} />
      <Wheel cx={244} cy={100} r={16} />
    </G>
  );
}
