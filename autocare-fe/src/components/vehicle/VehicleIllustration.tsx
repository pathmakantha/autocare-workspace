import React from 'react';
import { Image, Platform, View } from 'react-native';
import { VehicleCategory } from '@/utils/vehicle';
import type { BodyStyle } from '@/domain/bodyStyle';

const CATEGORY_STYLE: Record<VehicleCategory, BodyStyle> = { CAR: 'hatchback', VAN: 'van', MOTORCYCLE: 'motorcycle', THREE_WHEELER: 'threeWheeler' };

/**
 * Vehicle images made for AutoCare (three-quarter view, transparent background), one per
 * body style so a Toyota Aqua reads as a hatchback and a Honda Vezel as an SUV. There is
 * no sedan or scooter image yet: they use the nearest one. To add one, put the file in
 * assets/vehicles and point its entry here.
 */
const IMAGES: Record<BodyStyle, number> = {
  hatchback: require('../../../assets/vehicles/hatchback.webp'),
  sedan: require('../../../assets/vehicles/hatchback.webp'),
  kei: require('../../../assets/vehicles/kei.webp'),
  suv: require('../../../assets/vehicles/suv.webp'),
  pickup: require('../../../assets/vehicles/pickup.webp'),
  van: require('../../../assets/vehicles/van.webp'),
  motorcycle: require('../../../assets/vehicles/motorcycle.webp'),
  scooter: require('../../../assets/vehicles/motorcycle.webp'),
  threeWheeler: require('../../../assets/vehicles/three-wheeler.webp'),
};

// Decorative: hidden from screen readers. On web the native props would leak onto the DOM.
const hidden = Platform.OS === 'web' ? ({ 'aria-hidden': true } as object) : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };

/** Fills a width × 0.6·width box; the image is contained, sitting on the bottom edge. */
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
  // Parents size this from measured layout, which reads 0 (or less) before the first pass.
  const width = Math.max(0, requested);
  return (
    <View style={{ width, height: width * 0.6, justifyContent: 'flex-end' }} {...hidden}>
      <Image source={IMAGES[style]} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
    </View>
  );
}
