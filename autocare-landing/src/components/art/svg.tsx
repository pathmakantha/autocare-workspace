/**
 * The react-native-svg element names, mapped to plain DOM SVG, so the app's vehicle
 * drawings can be reused here unchanged.
 */
import type { SVGProps } from 'react';

type P<T extends SVGElement> = SVGProps<T>;
export default function Svg(p: P<SVGSVGElement>) {
  return <svg xmlns="http://www.w3.org/2000/svg" {...p} />;
}
export const Circle = (p: P<SVGCircleElement>) => <circle {...p} />;
export const Defs = (p: P<SVGDefsElement>) => <defs {...p} />;
export const Ellipse = (p: P<SVGEllipseElement>) => <ellipse {...p} />;
export const G = (p: P<SVGGElement>) => <g {...p} />;
export const Line = (p: P<SVGLineElement>) => <line {...p} />;
export const LinearGradient = (p: P<SVGLinearGradientElement>) => <linearGradient {...p} />;
export const Path = (p: P<SVGPathElement>) => <path {...p} />;
export const RadialGradient = (p: P<SVGRadialGradientElement>) => <radialGradient {...p} />;
export const Rect = (p: P<SVGRectElement>) => <rect {...p} />;
export const Stop = (p: P<SVGStopElement>) => <stop {...p} />;
