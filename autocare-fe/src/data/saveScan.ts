import apiClient from '@/api/client';
import { store, guestStorage } from '@/redux/store';
import { scanSaved } from '@/redux/scanSaved';
import { Confirmation, guestResult, SavedScan } from '@/scan/confirmation';

export async function saveScan(vehicleId: string, request: Confirmation) {
  const state = store.getState();
  const vehicle = state.vehicles.vehicles.find((v) => v.id === vehicleId && !v.locked);
  if (!vehicle) throw Error('conflict');
  if (state.auth.isGuest) {
    const result = guestResult(vehicle, request, state.maintenance.records);
    store.dispatch(scanSaved(result));
    if (!(await guestStorage.flush())) throw Error('storage');
    return;
  }
  const { data } = await apiClient.post<SavedScan>(`/vehicles/${vehicleId}/scan-confirmations`, request, {
    timeout: 45000,
  });
  const auth = store.getState().auth;
  if (!auth.isAuthenticated || auth.token !== state.auth.token || auth.user?.id !== state.auth.user?.id) return;
  // The API uses null for absent dates, the local vehicle model uses ''.
  const v = data.vehicle;
  for (const key of ['licenseExpiry', 'insuranceExpiry', 'emissionTestExpiry', 'serviceReminderDate'] as const) {
    v[key] = v[key] ?? '';
  }
  store.dispatch(scanSaved(data));
}
