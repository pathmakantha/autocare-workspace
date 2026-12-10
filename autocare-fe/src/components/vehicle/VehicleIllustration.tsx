import { useSvgId } from '@/design/svgId';
import React from 'react';
import { Platform } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { VehicleCategory } from '@/utils/vehicle';
import type { BodyStyle } from '@/domain/bodyStyle';

const CATEGORY_STYLE: Record<VehicleCategory, BodyStyle> = { CAR: 'sedan', VAN: 'van', MOTORCYCLE: 'motorcycle', THREE_WHEELER: 'threeWheeler' };

/**
 * Side-profile illustrations drawn for AutoCare (no third-party artwork), one per body
 * style so a Toyota Aqua reads as a hatchback and a Honda Vezel as an SUV. One shared
 * silver body gradient keeps them consistent on the navy hero.
 */
// Decorative: hidden from screen readers. On web the native props would leak onto the DOM.
const hidden = Platform.OS === 'web' ? ({ 'aria-hidden': true } as object) : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };

export function VehicleIllustration({
  category = 'CAR',
  bodyStyle,
  width: requested = 300,
}: {
  category?: VehicleCategory;
  /** Takes precedence over category: see vehicleBodyStyle(). */
  bodyStyle?: BodyStyle;
  width?: number;
}) {
  const style = bodyStyle ?? CATEGORY_STYLE[category];
  const Body = BODIES[style];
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
      <Body {...ids} />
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

type BodyProps = { bodyId: string; glassId: string };
const TAIL = '#D2475A';

function Hatchback({ bodyId, glassId }: BodyProps) {
  return (
    <G>
      <Path
        d="M30 92 L33 62 Q35 50 50 46 L104 40 L134 26 Q142 22 156 22 L206 24 Q218 25 226 34 L248 56 L274 62 Q284 65 285 74 L286 92 Q286 98 280 98 L36 98 Q30 98 30 92 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Path d="M56 50 L100 44 L100 58 L52 60 Z" fill={`url(#${glassId})`} />
      <Path d="M108 44 L136 30 Q142 27 150 27 L160 27 L160 58 L106 58 Z" fill={`url(#${glassId})`} />
      <Path d="M168 27 L204 28 Q214 29 220 36 L238 58 L168 58 Z" fill={`url(#${glassId})`} />
      <Path d="M164 27 L164 92" stroke="#8C9AAD" strokeWidth={1} />
      <Path d="M32 62 L40 62 L40 74 L31 74 Z" fill={TAIL} />
      <Path d="M264 64 L282 70 L284 78 L262 72 Z" fill="#F4F8FC" />
      <Wheel cx={82} cy={96} r={18} />
      <Wheel cx={230} cy={96} r={18} />
    </G>
  );
}

function Kei({ bodyId, glassId }: BodyProps) {
  return (
    <G>
      <Path
        d="M46 92 L48 40 Q50 22 70 20 L194 20 Q210 20 218 32 L244 62 L266 66 Q276 68 277 78 L278 92 Q278 98 272 98 L52 98 Q46 98 46 92 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Path d="M62 32 Q64 26 72 26 L122 26 L122 60 L60 60 Z" fill={`url(#${glassId})`} />
      <Path d="M130 26 L190 26 Q202 26 208 34 L230 60 L130 60 Z" fill={`url(#${glassId})`} />
      <Path d="M126 26 L126 92" stroke="#8C9AAD" strokeWidth={1} />
      <Path d="M48 50 L54 50 L54 66 L47 66 Z" fill={TAIL} />
      <Path d="M258 68 L276 72 L277 80 L258 76 Z" fill="#F4F8FC" />
      <Wheel cx={90} cy={96} r={17} />
      <Wheel cx={230} cy={96} r={17} />
    </G>
  );
}

function Suv({ bodyId, glassId }: BodyProps) {
  return (
    <G>
      <Path d="M100 15 L214 15" stroke="#C9D3DE" strokeWidth={3} strokeLinecap="round" />
      <Path
        d="M24 86 L26 54 Q28 42 42 40 L92 36 L118 21 Q126 18 140 18 L208 18 Q222 19 230 28 L252 50 L276 56 Q286 59 286 70 L287 86 Q287 92 281 92 L30 92 Q24 92 24 86 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Path d="M40 46 L88 41 L88 56 L36 57 Z" fill={`url(#${glassId})`} />
      <Path d="M96 40 L120 25 Q126 22 134 22 L160 22 L160 56 L94 56 Z" fill={`url(#${glassId})`} />
      <Path d="M168 22 L206 22 Q216 23 222 30 L242 54 L168 56 Z" fill={`url(#${glassId})`} />
      <Path d="M164 22 L164 86" stroke="#8C9AAD" strokeWidth={1} />
      <Path d="M26 58 L34 58 L33 72 L25 72 Z" fill={TAIL} />
      <Path d="M266 58 L284 64 L285 72 L264 68 Z" fill="#F4F8FC" />
      <Path d="M24 80 L287 80" stroke="#5B6B80" strokeWidth={2} opacity={0.5} />
      <Wheel cx={80} cy={94} r={21} />
      <Wheel cx={230} cy={94} r={21} />
    </G>
  );
}

function Pickup({ bodyId, glassId }: BodyProps) {
  return (
    <G>
      <Path
        d="M20 90 L20 60 L132 58 L134 30 Q136 22 146 22 L196 22 Q208 22 216 30 L238 54 L274 60 Q286 62 286 74 L287 90 Q287 96 281 96 L26 96 Q20 96 20 90 Z"
        fill={`url(#${bodyId})`}
        stroke="#E8EEF5"
        strokeWidth={1.2}
      />
      <Path d="M22 62 L130 61" stroke="#8C9AAD" strokeWidth={1.5} />
      <Path d="M142 28 L176 28 L176 56 L140 56 Z" fill={`url(#${glassId})`} />
      <Path d="M182 28 L196 28 Q206 28 212 34 L232 56 L182 56 Z" fill={`url(#${glassId})`} />
      <Path d="M21 64 L28 64 L28 76 L21 76 Z" fill={TAIL} />
      <Path d="M266 62 L284 68 L285 76 L264 72 Z" fill="#F4F8FC" />
      <Wheel cx={72} cy={96} r={20} />
      <Wheel cx={234} cy={96} r={20} />
    </G>
  );
}

function Scooter({ bodyId }: BodyProps) {
  return (
    <G>
      <Wheel cx={80} cy={100} r={16} />
      <Wheel cx={226} cy={100} r={16} />
      <Path d="M54 94 Q56 70 88 64 L150 62 Q162 62 166 72 L178 94 Z" fill={`url(#${bodyId})`} stroke="#E8EEF5" strokeWidth={1.2} />
      <Path d="M150 90 L206 90" stroke="#7D8DA2" strokeWidth={6} strokeLinecap="round" />
      <Path d="M196 40 L214 40 L224 98 L200 98 Q186 70 196 40 Z" fill={`url(#${bodyId})`} stroke="#E8EEF5" strokeWidth={1.2} />
      <Path d="M90 58 Q120 48 158 54 L156 63 L92 65 Z" fill="#2A3F58" />
      <Path d="M206 38 L198 22 L184 22" stroke="#C9D3DE" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d="M214 44 L228 46 L226 55 L214 53 Z" fill="#F4F8FC" />
      <Path d="M56 74 L64 72 L62 80 L55 80 Z" fill={TAIL} />
    </G>
  );
}

const BODIES: Record<BodyStyle, (p: BodyProps) => React.ReactElement> = {
  sedan: Sedan,
  hatchback: Hatchback,
  kei: Kei,
  suv: Suv,
  pickup: Pickup,
  van: Van,
  motorcycle: Motorcycle,
  scooter: Scooter,
  threeWheeler: ThreeWheeler,
};
