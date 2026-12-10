import React, { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import qrcode from 'qrcode-generator';

// The default byte encoder truncates characters to 8 bits; encode as UTF-8 so any
// decoded text round-trips exactly. (The ESM build has no stringToBytesFuncs table.)
qrcode.stringToBytes = (s: string) => Array.from(unescape(encodeURIComponent(s)), (ch) => ch.charCodeAt(0));

/**
 * Draws a QR for text the user already holds (their decoded official fuel pass QR), so
 * it can be shown at the pump from inside AutoCare. The content is passed through as is;
 * a scanner reads back exactly the decoded text.
 */
export function QrCode({ value, size = 220, color = '#000000', background = '#FFFFFF' }: { value: string; size?: number; color?: string; background?: string }) {
  const { path, count } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(value, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
    }
    return { path: d, count: n + 8 }; // 4-module quiet zone on every side
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityRole="image" accessibilityLabel="Fuel pass QR code">
      <Rect x={0} y={0} width={count} height={count} fill={background} />
      <Path d={path} fill={color} />
    </Svg>
  );
}
