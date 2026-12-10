/**
 * Works out which renewals and reminders deserve an email today. Pure functions only,
 * so the rules can be checked without a database or a mail provider.
 *
 * Every alert has a stage (30 days out, 7 days, tomorrow, today, overdue...). An alert is
 * emailed once per stage: the job logs `key` after sending and skips keys it has seen.
 * Someone who adds a licence expiring in 5 days therefore gets the "7 days" alert now,
 * then "tomorrow", "today" and "overdue" — never the same one twice.
 */

/** Sri Lanka has no daylight saving: a fixed UTC+05:30 is exact all year. */
const SL_OFFSET_MS = (5 * 60 + 30) * 60_000;
const DAY_MS = 86_400_000;

/** Overdue items older than this are left alone, so years-old data doesn't flood an inbox. */
const OVERDUE_WINDOW_DAYS = 30;
/** Default warning distance for mileage reminders that don't set their own. */
const DEFAULT_KM_BEFORE = 500;

export interface VehicleInput {
  id: string;
  name: string;
  registrationNumber: string;
  mileage: number;
  licenseExpiry: Date | null;
  insuranceExpiry: Date | null;
  emissionTestExpiry: Date | null;
  serviceReminderDate: Date | null;
}

export interface ReminderInput {
  id: string;
  vehicleId: string;
  title: string;
  triggerType: string;
  dueDate: Date | null;
  dueMileage: number | null;
  notifyDaysBefore: number | null;
  notifyKmBefore: number | null;
  completedAt: Date | null;
}

export type DueKind = 'license' | 'insurance' | 'emission' | 'service' | 'reminder';

export interface DueItem {
  key: string;
  kind: DueKind;
  vehicleName: string;
  registrationNumber: string;
  title: string;
  /** Set for date-based items: whole days until due, negative once overdue. */
  daysLeft?: number;
  dueDate?: Date;
  /** Set for mileage-based items: kilometres until due, negative once past. */
  kmLeft?: number;
  dueMileage?: number;
  overdue: boolean;
}

/** Midnight UTC of today's calendar date in Sri Lanka, for comparing against stored dates. */
export function sriLankaToday(now: Date = new Date()): number {
  const local = new Date(now.getTime() + SL_OFFSET_MS);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
}

/** Dates are stored as midnight UTC of the chosen day (`YYYY-MM-DD`), so compare calendar days. */
function daysUntil(due: Date, today: number): number {
  const dueDay = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  return Math.round((dueDay - today) / DAY_MS);
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/**
 * The stage a date-based item is in today, or null when it is not yet inside any
 * warning window (or has been overdue for too long to be worth an email).
 */
export function dateStage(daysLeft: number, thresholds: number[]): string | null {
  if (daysLeft < 0) return daysLeft >= -OVERDUE_WINDOW_DAYS ? 'overdue' : null;
  const sorted = [...new Set(thresholds)].filter((t) => t >= 0).sort((a, b) => a - b);
  const hit = sorted.find((t) => daysLeft <= t);
  return hit === undefined ? null : `d${hit}`;
}

export function mileageStage(kmLeft: number, kmBefore: number): string | null {
  if (kmLeft <= 0) return 'due';
  if (kmLeft <= kmBefore) return 'soon';
  return null;
}

const VEHICLE_DATES: { kind: DueKind; field: keyof VehicleInput; title: string; thresholds: number[] }[] = [
  { kind: 'license', field: 'licenseExpiry', title: 'Revenue licence renewal', thresholds: [30, 7, 1, 0] },
  { kind: 'insurance', field: 'insuranceExpiry', title: 'Insurance renewal', thresholds: [30, 7, 1, 0] },
  { kind: 'emission', field: 'emissionTestExpiry', title: 'Emission test', thresholds: [30, 7, 1, 0] },
  { kind: 'service', field: 'serviceReminderDate', title: 'Vehicle service', thresholds: [7, 1, 0] },
];

/** Everything that has entered a new stage today, across one user's vehicles. */
export function collectDueItems(vehicles: VehicleInput[], reminders: ReminderInput[], now: Date = new Date()): DueItem[] {
  const today = sriLankaToday(now);
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const items: DueItem[] = [];

  for (const v of vehicles) {
    for (const spec of VEHICLE_DATES) {
      const due = v[spec.field] as Date | null;
      if (!due) continue;
      const daysLeft = daysUntil(due, today);
      const stage = dateStage(daysLeft, spec.thresholds);
      if (!stage) continue;
      items.push({
        key: `${spec.kind}:${v.id}:${isoDay(due)}:${stage}`,
        kind: spec.kind,
        vehicleName: v.name,
        registrationNumber: v.registrationNumber,
        title: spec.title,
        daysLeft,
        dueDate: due,
        overdue: daysLeft < 0,
      });
    }
  }

  for (const r of reminders) {
    if (r.completedAt) continue;
    const v = byId.get(r.vehicleId);
    if (!v) continue;
    const base = { kind: 'reminder' as const, vehicleName: v.name, registrationNumber: v.registrationNumber, title: r.title };

    if (r.dueDate && (r.triggerType === 'DATE' || r.triggerType === 'BOTH')) {
      const daysLeft = daysUntil(r.dueDate, today);
      const thresholds = r.notifyDaysBefore != null ? [r.notifyDaysBefore, 1, 0] : [7, 1, 0];
      const stage = dateStage(daysLeft, thresholds);
      if (stage) {
        items.push({
          ...base,
          key: `reminder:${r.id}:${isoDay(r.dueDate)}:${stage}`,
          daysLeft,
          dueDate: r.dueDate,
          overdue: daysLeft < 0,
        });
      }
    }

    if (r.dueMileage != null && (r.triggerType === 'MILEAGE' || r.triggerType === 'BOTH')) {
      const kmLeft = r.dueMileage - v.mileage;
      const stage = mileageStage(kmLeft, r.notifyKmBefore ?? DEFAULT_KM_BEFORE);
      if (stage) {
        items.push({
          ...base,
          key: `reminder-km:${r.id}:${r.dueMileage}:${stage}`,
          kmLeft,
          dueMileage: r.dueMileage,
          overdue: kmLeft <= 0,
        });
      }
    }
  }

  // Most urgent first: overdue, then fewest days / km left.
  const urgency = (i: DueItem) => (i.overdue ? -1e9 : 0) + (i.daysLeft ?? (i.kmLeft ?? 0) / 100);
  return items.sort((a, b) => urgency(a) - urgency(b));
}
