import { createSelector } from '@reduxjs/toolkit';
import { useAppSelector } from '@/redux/hooks';
import type { RootState } from '@/redux/store';

/**
 * The vehicle list with the chosen primary vehicle first (settings.primaryVehicleId),
 * otherwise in the server's order (newest first). Every screen reads vehicles through
 * this, so "primary" means the same thing on Home, in lists and in default pickers.
 */
export const selectVehicles = createSelector(
  [(s: RootState) => s.vehicles.vehicles, (s: RootState) => s.settings.primaryVehicleId],
  (allVehicles, primaryId) => {
    const vehicles = allVehicles.filter((v) => !v.locked);
    const i = primaryId ? vehicles.findIndex((v) => v.id === primaryId) : -1;
    if (i <= 0) return vehicles;
    return [vehicles[i], ...vehicles.slice(0, i), ...vehicles.slice(i + 1)];
  }
);

export function useVehicles() {
  return useAppSelector(selectVehicles);
}
