import type { UiStrings } from '@/i18n/ui';
import type { MaintenanceRecord } from '@/types/maintenanceRecord';

/** Mirrors SERVICE_CATEGORIES in autocare-be/src/controllers/maintenance.controller.ts. */
export type ServiceCategory = 'OIL_CHANGE' | 'TYRES' | 'BRAKES' | 'BATTERY' | 'FULL_SERVICE' | 'REPAIR' | 'AC' | 'WASH' | 'OTHER';
export const SERVICE_CATEGORIES: ServiceCategory[] = ['OIL_CHANGE', 'FULL_SERVICE', 'TYRES', 'BRAKES', 'BATTERY', 'AC', 'REPAIR', 'WASH', 'OTHER'];

export function serviceCategoryLabel(c: string, t: UiStrings): string {
  const map: Record<ServiceCategory, string> = {
    OIL_CHANGE: t.svcOilChange,
    TYRES: t.svcTyres,
    BRAKES: t.svcBrakes,
    BATTERY: t.svcBattery,
    FULL_SERVICE: t.svcFullService,
    REPAIR: t.svcRepair,
    AC: t.svcAc,
    WASH: t.svcWash,
    OTHER: t.svcOther,
  };
  return map[c as ServiceCategory] ?? c;
}

/** Title for a record: its categories when it has them, else the legacy free-text type. */
export function recordTitle(r: MaintenanceRecord, t: UiStrings): string {
  if (r.categories && r.categories.length > 0) return r.categories.map((c) => serviceCategoryLabel(c, t)).join(', ');
  return r.serviceType || t.svcOther;
}

/** Newest first, ties broken by mileage. */
export function sortRecords(records: MaintenanceRecord[]) {
  return [...records].sort((a, b) => (a.serviceDate < b.serviceDate ? 1 : a.serviceDate > b.serviceDate ? -1 : b.mileage - a.mileage));
}
