import React from 'react';
import { Image, Platform, View } from 'react-native';
import { VehicleCategory } from '@/utils/vehicle';
import type { BodyStyle } from '@/domain/bodyStyle';
import { vehicleModelKey } from '@/domain/vehicleCatalog';
import { MODEL_ART } from './vehicleModelArt';

const CATEGORY_STYLE: Record<VehicleCategory, BodyStyle> = { CAR: 'hatchback', VAN: 'van', MOTORCYCLE: 'motorcycle', THREE_WHEELER: 'threeWheeler' };

// Each body style retains its own fallback for models without dedicated art.
const IMAGES: Record<BodyStyle, number> = {
  hatchback: require('../../../assets/vehicles/hatchback.webp'),
  sedan: require('../../../assets/vehicles/sedan.webp'),
  kei: require('../../../assets/vehicles/kei.webp'),
  suv: require('../../../assets/vehicles/suv.webp'),
  pickup: require('../../../assets/vehicles/pickup.webp'),
  van: require('../../../assets/vehicles/van.webp'),
  motorcycle: require('../../../assets/vehicles/motorcycle.webp'),
  scooter: require('../../../assets/vehicles/scooter.webp'),
  threeWheeler: require('../../../assets/vehicles/three-wheeler.webp'),
};

// Decorative: hidden from screen readers. On web the native props would leak onto the DOM.
const hidden = Platform.OS === 'web' ? ({ 'aria-hidden': true } as object) : { accessibilityElementsHidden: true, importantForAccessibility: 'no' as const };

/** Fills a width × 0.6·width box; the image is contained, sitting on the bottom edge. */
export function VehicleIllustration({
  category = 'CAR',
  bodyStyle,
  brand,
  model,
  width: requested = 300,
}: {
  category?: VehicleCategory;
  /** Takes precedence over category: see vehicleBodyStyle(). */
  bodyStyle?: BodyStyle;
  brand?: string;
  model?: string;
  width?: number;
}) {
  const style = bodyStyle ?? CATEGORY_STYLE[category];
  // Parents size this from measured layout, which reads 0 (or less) before the first pass.
  const width = Math.max(0, requested);
  return (
    <View style={{ width, height: width * 0.6, justifyContent: 'flex-end' }} {...hidden}>
      <Image source={MODEL_ART[vehicleModelKey(brand, model)] ?? IMAGES[style]} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
    </View>
  );
}
