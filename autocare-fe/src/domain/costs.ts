import type { MaintenanceRecord } from '@/types/maintenanceRecord';
import type { Expense, ExpenseCategory } from '@/types/expense';
import type { FuelLog } from '@/types/fuelLog';
import type { UiStrings } from '@/i18n/ui';
import { parseDate } from '@/utils/format';

/** Report categories: service records count as SERVICE (or REPAIR when flagged so). */
export type CostCategory = 'SERVICE' | ExpenseCategory;

export interface CostEntry {
  key: string;
  source: 'record' | 'expense' | 'fuelLog';
  sourceId: string;
  vehicleId: string;
  category: CostCategory;
  title: string;
  subtitle?: string | null;
  amount: number;
  date: string;
}

export function costCategoryLabel(c: CostCategory, t: UiStrings) {
  return {
    SERVICE: t.expService,
    FUEL: t.expFuel,
    INSURANCE: t.expInsurance,
    LICENCE: t.expLicence,
    REPAIR: t.expRepair,
    PARKING: t.expParking,
    WASH: t.expWash,
    OTHER: t.expOther,
  }[c];
}

/**
 * One list of everything the owner has spent: service records, standalone expenses
 * and the on-device fuel log from the fuel-pass screen.
 */
export function buildCostEntries(records: MaintenanceRecord[], expenses: Expense[], fuelLogs: FuelLog[], t: UiStrings): CostEntry[] {
  const out: CostEntry[] = [];
  for (const r of records) {
    if (!(r.cost > 0)) continue;
    const isRepair = (r.categories ?? []).length === 1 && r.categories![0] === 'REPAIR';
    out.push({
      key: `r:${r.id}`,
      source: 'record',
      sourceId: r.id,
      vehicleId: r.vehicleId,
      category: isRepair ? 'REPAIR' : 'SERVICE',
      title: r.serviceType,
      subtitle: r.garageName,
      amount: r.cost,
      date: r.serviceDate,
    });
  }
  for (const e of expenses) {
    out.push({
      key: `e:${e.id}`,
      source: 'expense',
      sourceId: e.id,
      vehicleId: e.vehicleId,
      category: e.category,
      title: e.title || costCategoryLabel(e.category, t),
      subtitle: null,
      amount: e.amount,
      date: e.date,
    });
  }
  for (const f of fuelLogs) {
    out.push({
      key: `f:${f.id}`,
      source: 'fuelLog',
      sourceId: f.id,
      vehicleId: f.vehicleId,
      category: 'FUEL',
      title: t.expFuel,
      subtitle: `${f.litres} L`,
      amount: f.litres * f.pricePerLitre,
      date: f.date,
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export function inMonth(entry: { date: string }, year: number, month: number) {
  const d = parseDate(entry.date);
  return !!d && d.getFullYear() === year && d.getMonth() === month;
}

export function sum(entries: { amount: number }[]) {
  return entries.reduce((s, e) => s + e.amount, 0);
}

export const BREAKDOWN_ORDER: CostCategory[] = ['SERVICE', 'FUEL', 'REPAIR', 'INSURANCE', 'LICENCE', 'PARKING', 'WASH', 'OTHER'];
