// Ported from autocare-fe/src/components/vehicle/VehicleIllustration.tsx (same drawings),
// rendered with DOM SVG through ./svg.
import React, { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from './svg';
import type { BodyStyle, VehicleCategory } from '@/lib/catalog';

function useSvgId(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

const CATEGORY_STYLE: Record<VehicleCategory, BodyStyle> = { CAR: 'sedan', VAN: 'van', MOTORCYCLE: 'motorcycle', THREE_WHEELER: 'threeWheeler' };

/**
 * Side-profile illustrations drawn for AutoCare (no third-party artwork), one per body
 * style so a Toyota Aqua reads as a hatchback and a Honda Vezel as an SUV.
 *
 * Every vehicle shares one set of paints: metallic silver bodywork with a sheen, tinted
 * glass with a reflection, alloy wheels with tyres and wheel wells, real head and tail
 * lamps, and a soft contact shadow. All drawn facing right on a 300 × 126 canvas.
 */
// Decorative: hidden from screen readers. On web the native props would leak onto the DOM.
const hidden = { 'aria-hidden': true } as const;

type Ids = { paint: string; sheen: string; glass: string; rim: string; tyre: string; shadow: string; lamp: string; tail: string; dark: string; chrome: string };

export function VehicleIllustration({
  category = 'CAR',
  bodyStyle,
  width: requested = 300,
  className,
}: {
  className?: string;
  category?: VehicleCategory;
  /** Takes precedence over category: see vehicleBodyStyle(). */
  bodyStyle?: BodyStyle;
  width?: number;
}) {
  const style = bodyStyle ?? CATEGORY_STYLE[category];
  // Parents size this from measured layout, which reads 0 (or less) before the first pass.
  const width = Math.max(0, requested);
  const height = width * 0.42;
  const ids: Ids = {
    paint: useSvgId('paint'),
    sheen: useSvgId('sheen'),
    glass: useSvgId('glass'),
    rim: useSvgId('rim'),
    tyre: useSvgId('tyre'),
    shadow: useSvgId('shadow'),
    lamp: useSvgId('lamp'),
    tail: useSvgId('tail'),
    dark: useSvgId('dark'),
    chrome: useSvgId('chrome'),
  };
  const Body = BODIES[style];
  return (
    <Svg className={className} width={className ? undefined : width} height={className ? undefined : height} viewBox="0 0 300 126" {...hidden}>
      <Defs>
        <LinearGradient id={ids.paint} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F4F7FA" />
          <Stop offset="0.3" stopColor="#D3DBE5" />
          <Stop offset="0.58" stopColor="#A3B0C1" />
          <Stop offset="0.8" stopColor="#7E8DA1" />
          <Stop offset="1" stopColor="#5E6B7D" />
        </LinearGradient>
        <LinearGradient id={ids.sheen} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
          <Stop offset="0.32" stopColor="#FFFFFF" stopOpacity={0.32} />
          <Stop offset="0.4" stopColor="#FFFFFF" stopOpacity={0.05} />
          <Stop offset="0.7" stopColor="#FFFFFF" stopOpacity={0.18} />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={ids.glass} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4A6584" />
          <Stop offset="0.42" stopColor="#1E2F44" />
          <Stop offset="0.5" stopColor="#3A5270" />
          <Stop offset="0.58" stopColor="#1B2A3D" />
          <Stop offset="1" stopColor="#111C2A" />
        </LinearGradient>
        <RadialGradient id={ids.rim} cx="45%" cy="40%" r="60%">
          <Stop offset="0" stopColor="#F2F5F8" />
          <Stop offset="0.6" stopColor="#AEB9C6" />
          <Stop offset="1" stopColor="#6B7889" />
        </RadialGradient>
        <RadialGradient id={ids.tyre} cx="50%" cy="50%" r="50%">
          <Stop offset="0.7" stopColor="#1B2129" />
          <Stop offset="0.92" stopColor="#2C343F" />
          <Stop offset="1" stopColor="#151A20" />
        </RadialGradient>
        <RadialGradient id={ids.shadow} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#020812" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#020812" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={ids.lamp} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#CFE3FF" />
          <Stop offset="1" stopColor="#FFFFFF" />
        </LinearGradient>
        <LinearGradient id={ids.tail} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FF6B6B" />
          <Stop offset="1" stopColor="#A3172B" />
        </LinearGradient>
        <LinearGradient id={ids.dark} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3A4452" />
          <Stop offset="1" stopColor="#1A2029" />
        </LinearGradient>
        <LinearGradient id={ids.chrome} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F5F8FB" />
          <Stop offset="0.5" stopColor="#9AA6B4" />
          <Stop offset="1" stopColor="#D8DFE7" />
        </LinearGradient>
      </Defs>
      <Ellipse cx="152" cy="114" rx="138" ry="8" fill={`url(#${ids.shadow})`} />
      <Body ids={ids} />
    </Svg>
  );
}

/* ------------------------------------------------------------------ */
/* Shared parts                                                        */
/* ------------------------------------------------------------------ */

function Wheel({ cx, cy, r, ids, spokes = 5 }: { cx: number; cy: number; r: number; ids: Ids; spokes?: number }) {
  const rimR = r * 0.62;
  const arms = Array.from({ length: spokes }, (_, i) => {
    const a = (Math.PI * 2 * i) / spokes - Math.PI / 2;
    return { x: cx + Math.cos(a) * rimR * 0.92, y: cy + Math.sin(a) * rimR * 0.92 };
  });
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill={`url(#${ids.tyre})`} />
      <Circle cx={cx} cy={cy} r={r * 0.82} fill="none" stroke="#3A4350" strokeWidth={0.8} />
      <Circle cx={cx} cy={cy} r={rimR} fill={`url(#${ids.rim})`} />
      <Circle cx={cx} cy={cy} r={rimR * 0.78} fill="#2A323D" />
      {arms.map((p, i) => (
        <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="#C7D0DA" strokeWidth={r * 0.13} strokeLinecap="round" />
      ))}
      <Circle cx={cx} cy={cy} r={r * 0.15} fill="#E4E9EF" stroke="#7C8899" strokeWidth={0.6} />
      {/* Tyre highlight along the top edge. */}
      <Path d={`M${cx - r * 0.7} ${cy - r * 0.7} A${r} ${r} 0 0 1 ${cx + r * 0.7} ${cy - r * 0.7}`} stroke="#FFFFFF" strokeOpacity={0.12} strokeWidth={1.2} fill="none" />
    </G>
  );
}

/** Dark wheel well cut into the bodywork behind a wheel. */
function Arch({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return <Circle cx={cx} cy={cy} r={r + 3.5} fill="#0B1118" />;
}

interface CarSpec {
  body: string;
  windows: string[];
  wheels: [number, number];
  wheelY: number;
  wheelR: number;
  doorLines: string[];
  handles: [number, number][];
  mirror: string;
  headlamp: string;
  tailLamp: string;
  /** y of the crease line that runs along the flank. */
  crease: [number, number, number, number];
  extras?: (ids: Ids) => React.ReactNode;
}

function Car({ spec, ids }: { spec: CarSpec; ids: Ids }) {
  const [rx, fx] = spec.wheels;
  return (
    <G>
      <Path d={spec.body} fill={`url(#${ids.paint})`} />
      <Path d={spec.body} fill={`url(#${ids.sheen})`} />
      <Path d={spec.body} fill="none" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={0.9} />
      {spec.windows.map((d, i) => (
        <G key={i}>
          <Path d={d} fill={`url(#${ids.glass})`} />
          <Path d={d} fill="none" stroke="#0E1621" strokeWidth={1.4} strokeOpacity={0.8} />
        </G>
      ))}
      {/* Flank crease catching the light, and a darker sill below it. */}
      <Line x1={spec.crease[0]} y1={spec.crease[1]} x2={spec.crease[2]} y2={spec.crease[3]} stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.1} />
      <Line x1={spec.crease[0] + 2} y1={spec.crease[1] + 1.6} x2={spec.crease[2] - 2} y2={spec.crease[3] + 1.6} stroke="#4C596A" strokeOpacity={0.35} strokeWidth={1} />
      {spec.doorLines.map((d, i) => (
        <Path key={i} d={d} stroke="#56637A" strokeOpacity={0.75} strokeWidth={0.9} fill="none" />
      ))}
      {spec.handles.map(([x, y], i) => (
        <Rect key={i} x={x} y={y} width={11} height={2.6} rx={1.3} fill="#5D6A7C" />
      ))}
      <Path d={spec.mirror} fill={`url(#${ids.dark})`} />
      <Path d={spec.headlamp} fill={`url(#${ids.lamp})`} stroke="#7E8FA6" strokeWidth={0.6} />
      <Path d={spec.tailLamp} fill={`url(#${ids.tail})`} />
      {spec.extras?.(ids)}
      <Arch cx={rx} cy={spec.wheelY} r={spec.wheelR} />
      <Arch cx={fx} cy={spec.wheelY} r={spec.wheelR} />
      <Wheel cx={rx} cy={spec.wheelY} r={spec.wheelR} ids={ids} />
      <Wheel cx={fx} cy={spec.wheelY} r={spec.wheelR} ids={ids} />
    </G>
  );
}

/* ------------------------------------------------------------------ */
/* Cars                                                                */
/* ------------------------------------------------------------------ */

const SEDAN: CarSpec = {
  body: 'M18 96 C18 87 20 80 27 76 L42 72 C62 68 86 66 100 64 L127 41 C133 36 141 34 151 34 L190 34 C202 34 210 37 218 43 L243 62 C262 64 276 67 283 72 C287 75 288 82 288 90 L288 96 C288 99 286 100 283 100 L22 100 C19 100 18 98 18 96 Z',
  windows: ['M108 63 L131 43 Q136 39 143 39 L160 39 L160 63 Z', 'M167 39 L189 39 Q199 39 206 44 L230 63 L167 63 Z'],
  wheels: [76, 230],
  wheelY: 98,
  wheelR: 18,
  doorLines: ['M110 65 Q107 80 111 95', 'M163.5 40 L163.5 95', 'M212 65 Q214 72 211 79'],
  handles: [[130, 70], [182, 70]],
  mirror: 'M214 58 L225 55 L227 62 L216 63 Z',
  headlamp: 'M265 69 L283 73 Q286 77 284 80 L266 77 Z',
  tailLamp: 'M18.5 79 L30 77 L30 86 L18.5 87 Z',
  crease: [26, 78, 283, 76],
  extras: (ids) => <Path d="M262 92 L288 92 L288 96 L264 96 Z" fill={`url(#${ids.dark})`} opacity={0.7} />,
};

const HATCHBACK: CarSpec = {
  body: 'M28 96 L28 70 C28 60 32 52 44 48 L96 42 L128 28 C134 25 142 24 152 24 L200 25 C212 26 220 30 228 38 L250 58 C266 61 278 65 284 71 C287 75 288 82 288 90 L288 96 C288 99 286 100 283 100 L32 100 C29 100 28 98 28 96 Z',
  windows: ['M52 52 L97 46 L97 60 L48 61 Z', 'M105 45 L132 32 Q138 29 146 29 L160 29 L160 60 L103 60 Z', 'M167 29 L199 30 Q209 31 215 37 L238 60 L167 60 Z'],
  wheels: [80, 232],
  wheelY: 98,
  wheelR: 18,
  doorLines: ['M101 46 L101 95', 'M163.5 30 L163.5 95', 'M213 62 Q215 70 212 78'],
  handles: [[124, 67], [182, 67]],
  mirror: 'M212 55 L223 52 L225 59 L214 60 Z',
  headlamp: 'M266 66 L284 72 Q286 76 284 79 L264 75 Z',
  tailLamp: 'M28.5 60 L37 60 L37 75 L28.5 75 Z',
  crease: [32, 74, 283, 72],
  extras: (ids) => <Path d="M262 92 L288 92 L288 96 L264 96 Z" fill={`url(#${ids.dark})`} opacity={0.7} />,
};

const KEI: CarSpec = {
  body: 'M44 96 L44 36 C44 24 50 18 64 18 L196 18 C208 18 214 22 220 30 L246 62 C262 64 274 68 278 74 C280 78 281 84 281 90 L281 96 C281 99 279 100 276 100 L48 100 C45 100 44 98 44 96 Z',
  windows: ['M56 29 Q58 24 64 24 L118 24 L118 60 L54 60 Z', 'M126 24 L190 24 Q200 24 206 30 L232 60 L126 60 Z'],
  wheels: [90, 232],
  wheelY: 98,
  wheelR: 17,
  doorLines: ['M122 25 L122 95', 'M208 62 Q210 70 207 78', 'M60 62 L60 80'],
  handles: [[100, 66], [168, 66]],
  mirror: 'M210 54 L221 51 L223 58 L212 59 Z',
  headlamp: 'M261 65 L277 71 L279 78 L261 74 Z',
  tailLamp: 'M44.5 42 L51 42 L51 62 L44.5 62 Z',
  crease: [48, 72, 277, 72],
  extras: (ids) => <Path d="M256 92 L281 92 L281 96 L258 96 Z" fill={`url(#${ids.dark})`} opacity={0.7} />,
};

const SUV: CarSpec = {
  body: 'M22 90 L22 58 C22 46 28 40 42 38 L90 34 L116 20 C122 17 130 16 142 16 L208 16 C220 17 228 21 234 28 L254 50 C270 53 280 57 285 63 C288 67 289 74 289 82 L289 90 C289 93 287 94 284 94 L26 94 C23 94 22 92 22 90 Z',
  windows: ['M38 44 L86 39 L86 56 L34 57 Z', 'M94 38 L118 23 Q124 20 132 20 L158 20 L158 56 L92 56 Z', 'M166 20 L206 20 Q216 21 222 28 L244 55 L166 56 Z'],
  wheels: [78, 232],
  wheelY: 95,
  wheelR: 20,
  doorLines: ['M90 39 L90 88', 'M162 21 L162 88', 'M222 58 Q225 66 222 72'],
  handles: [[112, 63], [180, 63]],
  mirror: 'M222 50 L234 47 L236 55 L224 56 Z',
  headlamp: 'M267 55 L286 61 L287 69 L265 65 Z',
  tailLamp: 'M22.5 50 L31 50 L31 66 L22.5 66 Z',
  crease: [26, 68, 285, 66],
  extras: (ids) => (
    <G>
      {/* Roof rails and the dark cladding along the sills. */}
      <Rect x={104} y={11} width={108} height={3.4} rx={1.7} fill={`url(#${ids.dark})`} />
      <Rect x={110} y={13} width={4} height={4} fill="#2A323D" />
      <Rect x={200} y={13} width={4} height={4} fill="#2A323D" />
      <Path d="M22 82 L289 82 L289 90 C289 93 287 94 284 94 L26 94 C23 94 22 92 22 90 Z" fill={`url(#${ids.dark})`} opacity={0.85} />
    </G>
  ),
};

const PICKUP: CarSpec = {
  body: 'M18 92 L18 58 L130 56 L132 30 C133 23 138 20 146 20 L198 20 C210 20 218 24 224 30 L244 52 C264 55 278 59 284 65 C287 69 288 76 288 84 L288 92 C288 95 286 96 283 96 L22 96 C19 96 18 94 18 92 Z',
  windows: ['M140 27 L174 27 L174 54 L138 54 Z', 'M181 27 L198 27 Q208 27 214 33 L234 54 L181 54 Z'],
  wheels: [70, 234],
  wheelY: 95,
  wheelR: 19,
  doorLines: ['M134 30 L134 90', 'M177.5 28 L177.5 90', 'M126 58 L126 90'],
  handles: [[150, 61], [194, 61]],
  mirror: 'M216 48 L228 45 L230 53 L218 54 Z',
  headlamp: 'M267 59 L286 65 L287 73 L265 69 Z',
  tailLamp: 'M18.5 61 L25 61 L25 76 L18.5 76 Z',
  crease: [22, 68, 284, 66],
  extras: (ids) => (
    <G>
      {/* Load bed: top rail and the dark gap of the tray. */}
      <Path d="M18 58 L130 56" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.4} />
      <Path d="M22 60 L128 58.2" stroke="#1C2430" strokeOpacity={0.55} strokeWidth={1.6} />
      <Path d="M262 88 L288 88 L288 92 L264 92 Z" fill={`url(#${ids.dark})`} opacity={0.7} />
      <Rect x={18} y={84} width={20} height={6} rx={1.5} fill={`url(#${ids.chrome})`} />
    </G>
  ),
};

const VAN: CarSpec = {
  body: 'M24 94 L26 44 C27 30 34 24 50 23 L206 22 C228 22 242 32 254 46 L276 66 C282 72 285 78 285 86 L285 94 C285 97 283 98 280 98 L28 98 C25 98 24 96 24 94 Z',
  windows: ['M40 37 Q40 32 45 32 L92 32 L92 58 L40 58 Z', 'M100 32 L152 32 L152 58 L100 58 Z', 'M160 32 L208 32 Q224 32 234 44 L252 62 L160 62 Z'],
  wheels: [74, 236],
  wheelY: 98,
  wheelR: 18,
  doorLines: ['M96 33 L96 94', 'M156 33 L156 94', 'M244 66 Q247 74 244 80'],
  handles: [[140, 66], [196, 68]],
  mirror: 'M244 56 L256 53 L258 61 L246 62 Z',
  headlamp: 'M265 70 L283 76 L284 84 L263 80 Z',
  tailLamp: 'M24.5 50 L31 50 L31 70 L24.5 70 Z',
  crease: [28, 74, 281, 74],
  extras: (ids) => (
    <G>
      <Path d="M98 64 L154 64" stroke="#56637A" strokeOpacity={0.6} strokeWidth={1.4} />
      <Path d="M260 90 L285 90 L285 94 L262 94 Z" fill={`url(#${ids.dark})`} opacity={0.7} />
    </G>
  ),
};

const Sedan = ({ ids }: { ids: Ids }) => <Car spec={SEDAN} ids={ids} />;
const Hatchback = ({ ids }: { ids: Ids }) => <Car spec={HATCHBACK} ids={ids} />;
const Kei = ({ ids }: { ids: Ids }) => <Car spec={KEI} ids={ids} />;
const Suv = ({ ids }: { ids: Ids }) => <Car spec={SUV} ids={ids} />;
const Pickup = ({ ids }: { ids: Ids }) => <Car spec={PICKUP} ids={ids} />;
const Van = ({ ids }: { ids: Ids }) => <Car spec={VAN} ids={ids} />;

/* ------------------------------------------------------------------ */
/* Two and three wheelers                                              */
/* ------------------------------------------------------------------ */

/** A wire/cast wheel for bikes: thin tyre, more spokes, visible brake disc. */
function BikeWheel({ cx, cy, r, ids }: { cx: number; cy: number; r: number; ids: Ids }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill={`url(#${ids.tyre})`} />
      <Circle cx={cx} cy={cy} r={r * 0.76} fill="#0E1319" />
      <Circle cx={cx} cy={cy} r={r * 0.72} fill="none" stroke={`url(#${ids.chrome})`} strokeWidth={2} />
      {Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI * i) / 3;
        return (
          <Line
            key={i}
            x1={cx + Math.cos(a) * r * 0.12}
            y1={cy + Math.sin(a) * r * 0.12}
            x2={cx + Math.cos(a) * r * 0.7}
            y2={cy + Math.sin(a) * r * 0.7}
            stroke="#B7C2CF"
            strokeWidth={2}
            strokeLinecap="round"
          />
        );
      })}
      <Circle cx={cx} cy={cy} r={r * 0.34} fill="none" stroke="#7C8899" strokeWidth={2.2} strokeDasharray="2 1.6" />
      <Circle cx={cx} cy={cy} r={r * 0.12} fill="#E4E9EF" />
    </G>
  );
}

function Motorcycle({ ids }: { ids: Ids }) {
  return (
    <G>
      {/* Swingarm, frame and fork sit behind the bodywork. */}
      <Path d="M72 90 L132 74" stroke={`url(#${ids.dark})`} strokeWidth={6} strokeLinecap="round" />
      <Path d="M98 60 L134 74 L200 54" stroke="#2A323D" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M208 40 L230 90" stroke={`url(#${ids.chrome})`} strokeWidth={5} strokeLinecap="round" />
      <BikeWheel cx={72} cy={90} r={25} ids={ids} />
      <BikeWheel cx={230} cy={90} r={25} ids={ids} />
      {/* Engine with cooling fins, exhaust with a chrome tip. */}
      <Rect x={114} y={64} width={52} height={28} rx={7} fill={`url(#${ids.dark})`} />
      {[0, 1, 2, 3].map((i) => (
        <Line key={i} x1={120} y1={70 + i * 5} x2={160} y2={70 + i * 5} stroke="#6A7686" strokeWidth={1.2} />
      ))}
      <Circle cx={148} cy={84} r={6} fill={`url(#${ids.chrome})`} />
      <Path d="M126 94 C108 100 82 99 52 92" stroke={`url(#${ids.chrome})`} strokeWidth={6} strokeLinecap="round" fill="none" />
      <Path d="M58 89 L44 87" stroke="#2A323D" strokeWidth={7} strokeLinecap="round" />
      {/* Rear cowl, seat, tank. */}
      <Path d="M58 60 C70 50 88 49 100 54 L98 62 L66 66 Z" fill={`url(#${ids.paint})`} />
      <Path d="M58 60 L64 58 L66 64 L59 65 Z" fill={`url(#${ids.tail})`} />
      <Path d="M90 56 C102 48 124 48 146 52 L144 61 C124 62 106 62 92 62 Z" fill="#1E242C" />
      <Path d="M92 53 C104 49 122 49 140 51" stroke="#FFFFFF" strokeOpacity={0.15} strokeWidth={1.2} fill="none" />
      <Path d="M140 58 C144 42 174 38 198 44 L204 58 C190 64 162 66 142 64 Z" fill={`url(#${ids.paint})`} />
      <Path d="M140 58 C144 42 174 38 198 44 L204 58 C190 64 162 66 142 64 Z" fill={`url(#${ids.sheen})`} />
      <Path d="M150 50 C164 44 182 43 196 47" stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} fill="none" />
      {/* Headlamp, handlebar, front mudguard. */}
      <Path d="M204 36 L212 30 L226 30" stroke="#C9D3DE" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M212 44 Q226 38 234 46 Q230 56 216 54 Z" fill={`url(#${ids.lamp})`} stroke="#7E8FA6" strokeWidth={0.6} />
      <Path d="M206 72 Q230 58 254 72" stroke={`url(#${ids.paint})`} strokeWidth={5} strokeLinecap="round" fill="none" />
    </G>
  );
}

function Scooter({ ids }: { ids: Ids }) {
  return (
    <G>
      <BikeWheel cx={84} cy={98} r={16} ids={ids} />
      <BikeWheel cx={228} cy={98} r={16} ids={ids} />
      {/* Floorboard between the wheels. */}
      <Path d="M146 88 L206 88 L206 95 L146 95 Z" fill={`url(#${ids.dark})`} />
      {/* Rear body with the seat on top. */}
      <Path d="M60 94 C58 82 66 70 88 67 L160 65 C170 65 174 71 174 79 L174 90 L150 96 L64 96 Z" fill={`url(#${ids.paint})`} />
      <Path d="M60 94 C58 82 66 70 88 67 L160 65 C170 65 174 71 174 79 L174 90 L150 96 L64 96 Z" fill={`url(#${ids.sheen})`} />
      <Path d="M66 80 C90 77 140 75 170 77" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.1} fill="none" />
      <Path d="M88 66 C102 58 140 57 162 61 L160 67 L90 69 Z" fill="#1E242C" />
      <Path d="M60 80 L67 78 L66 86 L59 86 Z" fill={`url(#${ids.tail})`} />
      <Path d="M100 96 C90 100 70 100 60 96" stroke={`url(#${ids.chrome})`} strokeWidth={4} strokeLinecap="round" fill="none" />
      {/* Front apron, steering column, handlebar and lamp. */}
      <Path d="M196 94 C190 72 192 48 202 34 L216 34 C220 56 224 80 228 96 Z" fill={`url(#${ids.paint})`} />
      <Path d="M204 38 C200 56 200 76 204 92" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={1.1} fill="none" />
      <Path d="M210 34 L204 20" stroke="#5D6A7C" strokeWidth={4} strokeLinecap="round" />
      <Path d="M190 20 L216 17" stroke="#C9D3DE" strokeWidth={3.5} strokeLinecap="round" />
      <Path d="M208 22 Q220 20 224 28 Q218 33 208 31 Z" fill={`url(#${ids.lamp})`} stroke="#7E8FA6" strokeWidth={0.6} />
      <Path d="M210 84 Q228 72 246 84" stroke={`url(#${ids.paint})`} strokeWidth={4.5} strokeLinecap="round" fill="none" />
    </G>
  );
}

/**
 * Auto-rickshaw, the way it stands on Sri Lankan roads: tall and short, a fabric canopy
 * that curves down at the back, an open passenger bay, a narrow nose over one front wheel.
 */
function ThreeWheeler({ ids }: { ids: Ids }) {
  const tub = 'M62 70 C62 67 64 66 67 66 L190 66 L190 96 L66 96 C63.5 96 62 94.5 62 92 Z';
  const nose = 'M186 60 L221 60 C229 66 234 78 234 90 L234 94 C234 95.5 233 96 231.5 96 L186 96 Z';
  return (
    <G>
      {/* Canopy: roof plus the rear panel it folds down into. */}
      <Path d="M62 70 L62 36 C62 20 76 11 98 11 L180 11 C196 11 207 18 211 30 L214 39 L90 39 L90 70 Z" fill={`url(#${ids.dark})`} />
      <Path d="M70 20 C80 14 92 13.5 104 13.5 L182 13.5 C194 13.5 202 18 206 25" stroke="#FFFFFF" strokeOpacity={0.2} strokeWidth={1.3} fill="none" />
      <Path d="M68 44 Q68 40 72 40 L84 40 L84 58 L68 58 Z" fill={`url(#${ids.glass})`} opacity={0.8} />
      {/* Open bay: passenger bench, driver seat, handlebar. */}
      <Path d="M90 39 L198 39 L198 66 L90 66 Z" fill="#0D131B" />
      <Path d="M96 66 L96 48 Q96 44 101 44 L126 44 L126 66 Z" fill="#3B2F29" />
      <Path d="M98 60 L150 60 L150 66 L98 66 Z" fill="#4C3C33" />
      <Path d="M164 66 L164 54 Q164 50 168 50 L178 50 L178 66 Z" fill="#3B2F29" />
      <Path d="M182 54 L190 49 L198 49" stroke="#C9D3DE" strokeWidth={2.4} strokeLinecap="round" fill="none" />
      {/* Bodywork. */}
      <Path d={tub} fill={`url(#${ids.paint})`} />
      <Path d={tub} fill={`url(#${ids.sheen})`} />
      <Path d={nose} fill={`url(#${ids.paint})`} />
      <Path d={nose} fill={`url(#${ids.sheen})`} />
      <Path d="M64 74 L232 74" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.1} />
      <Path d="M64 76 L231 76" stroke="#4C596A" strokeOpacity={0.35} strokeWidth={1} />
      <Path d="M62 88 L190 88 L190 96 L66 96 C63.5 96 62 94.5 62 92 Z" fill={`url(#${ids.dark})`} opacity={0.8} />
      {/* Windscreen under the canopy's front edge, frame tubes. */}
      <Path d="M198 39 L213 39 L221 60 L198 60 Z" fill={`url(#${ids.glass})`} />
      <Path d="M198 39 L213 39 L221 60" stroke="#2A323D" strokeWidth={2} fill="none" strokeLinejoin="round" />
      <Line x1={90} y1={39} x2={90} y2={66} stroke={`url(#${ids.chrome})`} strokeWidth={2.4} />
      <Line x1={198} y1={39} x2={198} y2={62} stroke={`url(#${ids.chrome})`} strokeWidth={2.4} />
      {/* Lamps, front mudguard, wheels. */}
      <Circle cx={229} cy={72} r={4.2} fill={`url(#${ids.lamp})`} stroke="#7E8FA6" strokeWidth={0.6} />
      <Path d="M62.5 70 L68 70 L68 80 L62.5 80 Z" fill={`url(#${ids.tail})`} />
      <Arch cx={104} cy={100} r={13} />
      <Wheel cx={104} cy={100} r={13} ids={ids} spokes={4} />
      <Path d="M200 92 Q214 82 228 92" stroke="#0B1118" strokeWidth={4} fill="none" />
      <Wheel cx={214} cy={101} r={12} ids={ids} spokes={4} />
    </G>
  );
}

const BODIES: Record<BodyStyle, (p: { ids: Ids }) => React.ReactElement> = {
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
export { VehicleIllustration as VehicleArt };
