import type { Vehicle } from '../types/vehicle';
import type { MaintenanceRecord, MaintenanceRecordPayload } from '../types/maintenanceRecord';
import type { VehicleDocument } from '../types/document';
import type { Reminder } from '../types/reminder';

export type Effects =
  | { kind: 'meter'; mileage: number; expectedMileage: number }
  | {
      kind: 'service';
      record: MaintenanceRecordPayload;
      expectedMileage?: number;
      allowDuplicate: boolean;
      photo?: string;
    }
  | { kind: 'receipt'; photo: string }
  | ({ expiry: string; issuer?: string; referenceNumber?: string; photo?: string } & (
      | { kind: 'licence'; expectedExpiry?: string | null; override: boolean }
      | { kind: 'driver'; reminderTitle?: string }
    ));
export type Confirmation = Effects & { requestId: string; registration: string };
export type SavedScan = {
  vehicle: Vehicle;
  record?: MaintenanceRecord;
  document?: VehicleDocument;
  reminder?: Reminder;
};

export function guestResult(v: Vehicle, d: Confirmation, existing: MaintenanceRecord[]): SavedScan {
  const vehicle = { ...v };
  const vehicleId = vehicle.id;
  if (v.locked || d.registration !== v.registrationNumber) throw Error('conflict');
  const createdAt = new Date().toISOString();
  const result: SavedScan = { vehicle };
  if ((d.kind === 'meter' || d.kind === 'service') && d.expectedMileage !== undefined) {
    const km = d.kind === 'meter' ? d.mileage : d.record.mileage;
    if (v.mileage !== d.expectedMileage || km <= v.mileage) throw Error('conflict');
    vehicle.mileage = km;
  }
  if (d.kind === 'service') {
    if (
      !d.allowDuplicate &&
      existing.some(
        (r) =>
          r.vehicleId === vehicleId &&
          r.mileage === d.record.mileage &&
          r.serviceDate === d.record.serviceDate &&
          r.cost === d.record.cost
      )
    )
      throw Error('conflict');
    result.record = { id: 'r_' + d.requestId, vehicleId, ...d.record };
  }
  if (d.kind === 'licence' && d.expectedExpiry !== undefined) {
    if ((v.licenseExpiry || null) !== d.expectedExpiry) throw Error('conflict');
    vehicle.licenseExpiry = d.expiry;
  }
  if (d.kind === 'driver' && d.reminderTitle) {
    result.reminder = {
      id: 'rem_' + d.requestId,
      vehicleId,
      createdAt,
      title: d.reminderTitle,
      triggerType: 'DATE',
      dueDate: d.expiry,
      dueMileage: null,
      completedAt: null,
      notifyDaysBefore: null,
      notifyKmBefore: null,
      notes: null,
    };
  }
  if (d.kind !== 'meter' && d.photo) {
    const info = d.kind === 'driver' || d.kind === 'licence' ? d : null;
    result.document = {
      id: 'doc_' + d.requestId,
      vehicleId,
      createdAt,
      fileData: d.photo,
      mimeType: 'image/jpeg',
      type: d.kind === 'driver' ? 'DRIVING_LICENCE' : d.kind === 'licence' ? 'LICENSE' : 'RECEIPT',
      extractedExpiry: info?.expiry ?? null,
      extractedIssuer: info?.issuer ?? null,
      referenceNumber: info?.referenceNumber ?? null,
      notes: null,
      recordId: result.record?.id ?? null,
    };
  }
  return result;
}
