import { useMemo } from 'react';
import apiClient from '@/api/client';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import {
  addVehicleLocal,
  createVehicle,
  deleteVehicle,
  removeVehicleLocal,
  updateVehicle,
  updateVehicleLocal,
  setVehiclePhoto as setVehiclePhotoRemote,
} from '@/redux/slices/vehicleSlice';
import {
  addRecordLocal,
  createRecord,
  deleteRecord,
  removeRecordLocal,
  removeRecordsForVehicleLocal,
  updateRecord,
} from '@/redux/slices/maintenanceSlice';
import {
  addDocumentLocal,
  deleteDocument,
  removeDocumentLocal,
  removeDocumentsForVehicleLocal,
} from '@/redux/slices/documentsSlice';
import {
  createReminder,
  deleteReminder,
  removeReminderLocal,
  removeRemindersForVehicleLocal,
  updateReminder,
  upsertReminderLocal,
} from '@/redux/slices/remindersSlice';
import {
  addExpenseLocal,
  createExpense,
  deleteExpense,
  removeExpenseLocal,
  removeExpensesForVehicleLocal,
} from '@/redux/slices/expensesSlice';
import { removeFuelLogsForVehicle } from '@/redux/slices/fuelSlice';
import { reviewPrompt } from '@/review/reviewPrompt';
import { generateLocalId } from '@/utils/localId';
import type { Vehicle, VehiclePayload } from '@/types/vehicle';
import type { MaintenanceRecordPayload, MaintenanceRecord } from '@/types/maintenanceRecord';
import type { Reminder, ReminderPayload } from '@/types/reminder';
import type { ExpensePayload } from '@/types/expense';
import type { CreateDocumentPayload, VehicleDocument } from '@/types/document';

/** The API rejects '' for an optional date; the store keeps '' for "not set". */
function apiVehicle({ photo: _photo, ...p }: VehiclePayload) {
  // The photo has its own endpoint; sending it here would exceed the API's body limit.
  const d = (v: string) => (v ? v : null);
  return {
    ...p,
    licenseExpiry: d(p.licenseExpiry),
    insuranceExpiry: d(p.insuranceExpiry),
    emissionTestExpiry: d(p.emissionTestExpiry),
    serviceReminderDate: d(p.serviceReminderDate),
  };
}

export function errorMessage(e: unknown, fallback: string): string {
  const anyE = e as { response?: { data?: { message?: string } }; message?: string };
  return anyE?.response?.data?.message || fallback;
}

/**
 * Every write the redesigned screens make, in one place. Each action works in both
 * modes: signed in (API, then store) and guest (store only, persisted on device).
 */
export function useDataActions() {
  const dispatch = useAppDispatch();
  const isGuest = useAppSelector((s) => s.auth.isGuest);

  return useMemo(
    () => ({
      isGuest,

      async saveVehicle(payload: VehiclePayload, id?: string): Promise<Vehicle> {
        if (isGuest) {
          const v = { id: id ?? generateLocalId('v'), ...payload };
          dispatch(id ? updateVehicleLocal(v) : addVehicleLocal(v));
          if (!id) void reviewPrompt.recordAction();
          return v;
        }
        const body = apiVehicle(payload) as unknown as VehiclePayload;
        if (id) return dispatch(updateVehicle({ id, ...body })).unwrap();
        const created = await dispatch(createVehicle(body)).unwrap();
        void reviewPrompt.recordAction();
        return created;
      },

      /** Sets (data URI) or clears (null) a vehicle's photo. */
      async setVehiclePhoto(vehicle: Vehicle, photo: string | null): Promise<Vehicle> {
        if (isGuest) {
          const v = { ...vehicle, photo };
          dispatch(updateVehicleLocal(v));
          return v;
        }
        return dispatch(setVehiclePhotoRemote({ id: vehicle.id, photo })).unwrap();
      },

      async updateMileage(vehicle: Vehicle, mileage: number) {
        const { id, ...rest } = vehicle;
        if (isGuest) {
          dispatch(updateVehicleLocal({ ...vehicle, mileage }));
          return;
        }
        await dispatch(updateVehicle({ id, ...(apiVehicle({ ...rest, mileage }) as unknown as VehiclePayload) })).unwrap();
      },

      async deleteVehicle(id: string) {
        if (isGuest) dispatch(removeVehicleLocal(id));
        else await dispatch(deleteVehicle(id)).unwrap();
        // The server cascades; mirror that in the store (and on-device fuel logs).
        dispatch(removeRecordsForVehicleLocal(id));
        dispatch(removeDocumentsForVehicleLocal(id));
        dispatch(removeRemindersForVehicleLocal(id));
        dispatch(removeExpensesForVehicleLocal(id));
        dispatch(removeFuelLogsForVehicle(id));
      },

      async saveRecord(vehicleId: string, payload: MaintenanceRecordPayload, id?: string): Promise<MaintenanceRecord> {
        if (isGuest) {
          const r = { id: id ?? generateLocalId('r'), vehicleId, ...payload };
          if (id) dispatch(removeRecordLocal(id));
          dispatch(addRecordLocal(r));
          if (!id) void reviewPrompt.recordAction();
          return r;
        }
        if (id) return dispatch(updateRecord({ vehicleId, id, ...payload })).unwrap();
        const created = await dispatch(createRecord({ vehicleId, ...payload })).unwrap();
        void reviewPrompt.recordAction();
        return created;
      },

      async deleteRecord(vehicleId: string, id: string) {
        if (isGuest) dispatch(removeRecordLocal(id));
        else await dispatch(deleteRecord({ vehicleId, id })).unwrap();
      },

      async saveReminder(vehicleId: string, payload: ReminderPayload) {
        if (isGuest) {
          const r: Reminder = {
            id: generateLocalId('rem'),
            vehicleId,
            title: payload.title,
            triggerType: payload.triggerType,
            dueDate: payload.triggerType === 'MILEAGE' ? null : payload.dueDate ?? null,
            dueMileage: payload.triggerType === 'DATE' ? null : payload.dueMileage ?? null,
            notifyDaysBefore: payload.notifyDaysBefore ?? null,
            notifyKmBefore: payload.notifyKmBefore ?? null,
            notes: payload.notes ?? null,
            completedAt: null,
            createdAt: new Date().toISOString(),
          };
          dispatch(upsertReminderLocal(r));
          return r;
        }
        return dispatch(createReminder({ vehicleId, ...payload })).unwrap();
      },

      async setReminderCompleted(r: Reminder, completed: boolean) {
        if (isGuest) {
          dispatch(upsertReminderLocal({ ...r, completedAt: completed ? new Date().toISOString() : null }));
          return;
        }
        await dispatch(updateReminder({ vehicleId: r.vehicleId, id: r.id, completed })).unwrap();
      },

      async deleteReminder(r: Reminder) {
        if (isGuest) dispatch(removeReminderLocal(r.id));
        else await dispatch(deleteReminder({ vehicleId: r.vehicleId, id: r.id })).unwrap();
      },

      async saveExpense(vehicleId: string, payload: ExpensePayload) {
        if (isGuest) {
          dispatch(addExpenseLocal({ id: generateLocalId('exp'), vehicleId, createdAt: new Date().toISOString(), ...payload }));
          return;
        }
        await dispatch(createExpense({ vehicleId, ...payload })).unwrap();
      },

      async deleteExpense(vehicleId: string, id: string) {
        if (isGuest) dispatch(removeExpenseLocal(id));
        else await dispatch(deleteExpense({ vehicleId, id })).unwrap();
      },

      /** Uploads with real progress (axios onUploadProgress) on the signed-in path. */
      async uploadDocument(vehicleId: string, payload: CreateDocumentPayload, onProgress?: (pct: number) => void) {
        if (isGuest) {
          const doc: VehicleDocument = {
            id: generateLocalId('doc'),
            vehicleId,
            type: payload.type,
            mimeType: payload.mimeType,
            fileName: payload.fileName ?? null,
            extractedExpiry: payload.expiry ?? null,
            extractedIssuer: payload.issuer ?? null,
            referenceNumber: payload.referenceNumber ?? null,
            notes: payload.notes ?? null,
            recordId: payload.recordId ?? null,
            attachmentGroupId: payload.attachmentGroupId ?? null,
            createdAt: new Date().toISOString(),
            fileData: payload.fileData,
          };
          onProgress?.(100);
          dispatch(addDocumentLocal(doc));
          return doc;
        }
        const { data } = await apiClient.post<{ document: VehicleDocument }>(`/vehicles/${vehicleId}/documents`, payload, {
          // Large photos on a slow connection need longer than the default 10s.
          timeout: 120_000,
          onUploadProgress: (e) => {
            if (e.total) onProgress?.(Math.min(99, (e.loaded / e.total) * 100));
          },
        });
        onProgress?.(100);
        const doc = { ...data.document, vehicleId, fileData: payload.fileData };
        dispatch(addDocumentLocal(doc));
        return doc;
      },

      async deleteDocument(vehicleId: string, id: string) {
        if (isGuest) dispatch(removeDocumentLocal(id));
        else await dispatch(deleteDocument({ vehicleId, id })).unwrap();
      },
    }),
    [dispatch, isGuest]
  );
}
