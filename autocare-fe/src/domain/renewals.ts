import type { Vehicle } from '@/types/vehicle';
import type { MaintenanceRecord } from '@/types/maintenanceRecord';
import type { Reminder } from '@/types/reminder';
import type { UiStrings } from '@/i18n/ui';
import type { Tone } from '@/components/ui/Badge';
import { daysUntil, formatKm } from '@/utils/format';
import { fmt } from '@/i18n/ui';
import { vehicleDisplayName } from '@/utils/vehicle';

/** Service interval used until the API models one per vehicle. */
export const DEFAULT_SERVICE_INTERVAL_KM = 5000;

export type RenewalField = 'insuranceExpiry' | 'licenseExpiry' | 'emissionTestExpiry' | 'serviceReminderDate';
export const RENEWAL_FIELDS: RenewalField[] = ['insuranceExpiry', 'licenseExpiry', 'emissionTestExpiry', 'serviceReminderDate'];

export function renewalLabel(f: RenewalField, t: UiStrings) {
  return {
    insuranceExpiry: t.insurance,
    licenseExpiry: t.revenueLicence,
    emissionTestExpiry: t.emissionTest,
    serviceReminderDate: t.nextServiceDate,
  }[f];
}

/** Badge tone for a number of days left: ≤14 warning, <0 danger, otherwise healthy. */
export function toneForDays(days: number): Tone {
  if (days < 0) return 'danger';
  if (days <= 30) return 'warning';
  return 'success';
}

export function toneForKm(km: number): Tone {
  if (km < 0) return 'danger';
  if (km <= 1000) return 'warning';
  return 'success';
}

/* ------------------------------------------------------------------ */
/* Service forecast                                                    */
/* ------------------------------------------------------------------ */

export interface ServiceStatus {
  lastKm: number;
  dueKm: number;
  remainingKm: number;
  pct: number;
  lastLabel: string;
}

/** Next oil/full service by mileage, from the newest service record on the vehicle. */
export function serviceStatus(vehicle: Vehicle, records: MaintenanceRecord[], t: UiStrings): ServiceStatus | null {
  const recs = records
    .filter((r) => r.vehicleId === vehicle.id)
    .sort((a, b) => b.mileage - a.mileage || b.serviceDate.localeCompare(a.serviceDate));
  const last = recs[0];
  if (!last) return null;
  const dueKm = last.mileage + DEFAULT_SERVICE_INTERVAL_KM;
  const remainingKm = dueKm - vehicle.mileage;
  const pct = ((vehicle.mileage - last.mileage) / DEFAULT_SERVICE_INTERVAL_KM) * 100;
  return { lastKm: last.mileage, dueKm, remainingKm, pct, lastLabel: last.serviceType || t.svcFullService };
}

/* ------------------------------------------------------------------ */
/* Unified reminder items                                              */
/* ------------------------------------------------------------------ */

export type ReminderSource = 'vehicle' | 'custom' | 'service';

export interface ReminderItem {
  key: string;
  source: ReminderSource;
  vehicleId: string;
  vehicleName: string;
  title: string;
  /** Secondary line: "Toyota Aqua · 24 Dec 2026" or "At 85,000 km". */
  dateIso: string | null;
  dueKm: number | null;
  daysLeft: number | null;
  kmLeft: number | null;
  /** Sort key: smaller = more urgent. Days, with km converted at ~40 km/day. */
  urgency: number;
  icon: 'insurance' | 'licence' | 'emission' | 'service' | 'custom';
  completed: boolean;
  reminder?: Reminder;
  field?: RenewalField;
}

const KM_PER_DAY_ESTIMATE = 40;

export function buildReminderItems(
  vehicles: Vehicle[],
  records: MaintenanceRecord[],
  reminders: Reminder[],
  t: UiStrings
): ReminderItem[] {
  const items: ReminderItem[] = [];
  const byId = new Map(vehicles.map((v) => [v.id, v]));

  for (const v of vehicles) {
    const name = vehicleDisplayName(v);
    for (const field of RENEWAL_FIELDS) {
      const iso = v[field];
      const days = daysUntil(iso);
      if (days === null) continue;
      items.push({
        key: `${v.id}:${field}`,
        source: 'vehicle',
        vehicleId: v.id,
        vehicleName: name,
        title: renewalLabel(field, t),
        dateIso: iso,
        dueKm: null,
        daysLeft: days,
        kmLeft: null,
        urgency: days,
        icon: field === 'insuranceExpiry' ? 'insurance' : field === 'licenseExpiry' ? 'licence' : field === 'emissionTestExpiry' ? 'emission' : 'service',
        completed: false,
        field,
      });
    }
    const svc = serviceStatus(v, records, t);
    if (svc) {
      items.push({
        key: `${v.id}:service-km`,
        source: 'service',
        vehicleId: v.id,
        vehicleName: name,
        title: t.serviceDueAuto,
        dateIso: null,
        dueKm: svc.dueKm,
        daysLeft: null,
        kmLeft: svc.remainingKm,
        urgency: svc.remainingKm / KM_PER_DAY_ESTIMATE,
        icon: 'service',
        completed: false,
      });
    }
  }

  for (const r of reminders) {
    const v = byId.get(r.vehicleId);
    if (!v) continue;
    const days = r.triggerType !== 'MILEAGE' ? daysUntil(r.dueDate) : null;
    const kmLeft = r.triggerType !== 'DATE' && r.dueMileage != null ? r.dueMileage - v.mileage : null;
    const urgencyParts = [days, kmLeft != null ? kmLeft / KM_PER_DAY_ESTIMATE : null].filter((x): x is number => x != null);
    items.push({
      key: `custom:${r.id}`,
      source: 'custom',
      vehicleId: r.vehicleId,
      vehicleName: vehicleDisplayName(v),
      title: r.title,
      dateIso: r.triggerType !== 'MILEAGE' ? r.dueDate : null,
      dueKm: r.triggerType !== 'DATE' ? r.dueMileage : null,
      daysLeft: days,
      kmLeft,
      urgency: urgencyParts.length ? Math.min(...urgencyParts) : 9999,
      icon: 'custom',
      completed: !!r.completedAt,
      reminder: r,
    });
  }

  return items.sort((a, b) => a.urgency - b.urgency);
}

/** Badge text + tone for an item: the most urgent of its date and mileage triggers. */
export function reminderBadge(item: ReminderItem, t: UiStrings): { label: string; tone: Tone } {
  const dayTone = item.daysLeft != null ? toneForDays(item.daysLeft) : null;
  const kmTone = item.kmLeft != null ? toneForKm(item.kmLeft) : null;
  const useKm =
    item.kmLeft != null && (item.daysLeft == null || item.kmLeft / KM_PER_DAY_ESTIMATE < item.daysLeft);
  if (useKm && item.kmLeft != null) {
    const label = item.kmLeft < 0 ? fmt(t.kmAgo, { n: formatKm(-item.kmLeft, t).replace(` ${t.km}`, '') }) : formatKm(item.kmLeft, t);
    return { label, tone: kmTone ?? 'neutral' };
  }
  if (item.daysLeft != null) {
    const d = item.daysLeft;
    const label = d === 0 ? t.dueToday : d < 0 ? t.overdue : d === 1 ? t.dayLeft : fmt(t.daysLeft, { n: d });
    return { label, tone: dayTone ?? 'neutral' };
  }
  return { label: '—', tone: 'neutral' };
}

/** A vehicle's overall health badge: worst of its renewals and its service. */
export function vehicleHealth(v: Vehicle, records: MaintenanceRecord[], t: UiStrings): { label: string; tone: Tone } {
  const items = buildReminderItems([v], records, [], t);
  const worst = items[0];
  if (!worst) return { label: t.allGood, tone: 'success' };
  const { tone } = reminderBadge(worst, t);
  if (tone === 'danger') return { label: t.overdue, tone };
  if (tone === 'warning') return { label: t.dueSoon, tone };
  return { label: t.allGood, tone: 'success' };
}

export function kmSubtitle(km: number, t: UiStrings) {
  return fmt(t.atKm, { km: formatKm(km, t) });
}

/**
 * Hero-card status: "Active" unless something is overdue. Due-soon items are already
 * flagged on the next-service card and in renewals, so the hero stays calm.
 */
export function heroStatus(v: Vehicle, records: MaintenanceRecord[], t: UiStrings): { label: string; tone: Tone } {
  const h = vehicleHealth(v, records, t);
  return h.tone === 'danger' ? h : { label: t.active, tone: 'success' };
}
