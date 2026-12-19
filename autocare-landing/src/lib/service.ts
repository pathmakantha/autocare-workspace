/**
 * The app's service rule (autocare-fe/src/domain/renewals.ts): the next service is due
 * DEFAULT_SERVICE_INTERVAL_KM after the mileage of the last service record.
 */
export const DEFAULT_SERVICE_INTERVAL_KM = 5000;

export function servicePlan(currentKm: number, lastServiceKm: number) {
  const dueKm = lastServiceKm + DEFAULT_SERVICE_INTERVAL_KM;
  const remainingKm = dueKm - currentKm;
  const pct = Math.max(0, Math.min(100, ((currentKm - lastServiceKm) / DEFAULT_SERVICE_INTERVAL_KM) * 100));
  return { dueKm, remainingKm, pct };
}

export const groupKm = (n: number) => Math.round(n).toLocaleString('en-US');
