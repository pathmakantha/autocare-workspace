import React from 'react';
import { Image, View } from 'react-native';
import type { Vehicle } from '@/types/vehicle';
import { vehicleBodyStyle } from '@/domain/bodyStyle';
import { VehicleIllustration } from './VehicleIllustration';

/**
 * The vehicle's own photo when there is one, otherwise model-specific art or its body-style fallback.
 * The photo fills a 16:10 frame (the shape the picker crops to).
 */
export function VehiclePicture({
  vehicle,
  width,
  radius = 12,
}: {
  vehicle: Pick<Vehicle, 'vehicleType' | 'brand' | 'model' | 'photo'>;
  width: number;
  radius?: number;
}) {
  const w = Math.max(0, width);
  if (vehicle.photo) {
    return (
      <View style={{ width: w, height: w * 0.625, borderRadius: radius, overflow: 'hidden' }}>
        <Image source={{ uri: vehicle.photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
      </View>
    );
  }
  return <VehicleIllustration bodyStyle={vehicleBodyStyle(vehicle)} brand={vehicle.brand} model={vehicle.model} width={w} />;
}
