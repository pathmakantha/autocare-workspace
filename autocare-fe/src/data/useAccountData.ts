import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVehicles } from '@/redux/slices/vehicleSlice';
import { fetchAllRecords } from '@/redux/slices/maintenanceSlice';
import { fetchReminders } from '@/redux/slices/remindersSlice';
import { fetchExpenses } from '@/redux/slices/expensesSlice';
import { fetchAllDocuments } from '@/redux/slices/documentsSlice';
import { useAccountSync } from './useAccountSync';

/**
 * Loads everything the signed-in screens need once per session: vehicles first, then
 * records, reminders, expenses, documents, fuel fills, Fuel Pass QRs and preferences in parallel. Guests already have their
 * data restored from the device, so nothing is fetched for them.
 */
export function useAccountData() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((s) => s.auth.user?.id);
  const isAuthenticated = useAppSelector((s) => s.auth.isAuthenticated);
  const loadedFor = useRef<string | null>(null);
  const pullSynced = useAccountSync();

  const refresh = useCallback(async () => {
    try {
      const vehicles = await dispatch(fetchVehicles()).unwrap();
      const ids = vehicles.map((v) => v.id);
      await Promise.allSettled([
        dispatch(fetchAllRecords(ids)),
        dispatch(fetchReminders()),
        dispatch(fetchExpenses()),
        dispatch(fetchAllDocuments(ids)),
        pullSynced(ids),
      ]);
    } catch {
      // vehicle load failure is surfaced by the vehicles slice status
    }
  }, [dispatch, pullSynced]);

  useEffect(() => {
    if (!isAuthenticated || !userId) {
      loadedFor.current = null;
      return;
    }
    if (loadedFor.current === userId) return;
    loadedFor.current = userId;
    refresh();
  }, [isAuthenticated, userId, refresh]);

  return refresh;
}
