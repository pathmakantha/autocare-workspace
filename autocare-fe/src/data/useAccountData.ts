import { AppState } from 'react-native';
import { useCallback, useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchVehicles, setOwnedSharedVehicleIds } from '@/redux/slices/vehicleSlice';
import apiClient from '@/api/client';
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
  const plan = useAppSelector((s) => s.vehicles.accountPlan);
  const proUntil = useAppSelector((s) => s.vehicles.proUntil);
  const homePlusUntil = useAppSelector((s) => s.vehicles.homePlusUntil);
  const isGuest = useAppSelector((s) => s.auth.isGuest);
  const loadedFor = useRef<string | null>(null);
  const pullSynced = useAccountSync();

  const refresh = useCallback(async () => {
    try {
      const { vehicles } = await dispatch(fetchVehicles()).unwrap();
      const ids = vehicles.filter((v) => !v.locked).map((v) => v.id);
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

  // Admin plan changes and suspension become visible when returning to the app.
  useEffect(() => {
    if (!userId || !isAuthenticated || isGuest) return;
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => listener.remove();
  }, [userId, isAuthenticated, isGuest, refresh]);

  useEffect(() => {
    if (!proUntil || !userId || !isAuthenticated || isGuest) return;
    const deadline = Math.min(Date.parse(proUntil), homePlusUntil ? Date.parse(homePlusUntil) : Infinity);
    const delay = deadline - Date.now();
    const timer = delay < 2_147_483_000 ? setTimeout(refresh, Math.max(delay, 0) + 100) : undefined;
    return () => {
      clearTimeout(timer);
    };
  }, [proUntil, homePlusUntil, userId, isAuthenticated, isGuest, refresh]);

  useEffect(() => {
    if (!userId || !isAuthenticated || isGuest || plan !== 'family') {
      dispatch(setOwnedSharedVehicleIds([]));
      return;
    }
    const controller = new AbortController();
    let pending = false;
    const updateBadges = async () => {
      if (controller.signal.aborted || pending || (AppState.currentState && AppState.currentState !== 'active')) return;
      pending = true;
      try {
        const { data } = await apiClient.get<{ vehicleIds: string[] }>('/vehicles/share-status', { signal: controller.signal });
        if (!controller.signal.aborted && Array.isArray(data.vehicleIds)) dispatch(setOwnedSharedVehicleIds(data.vehicleIds));
      } catch {
        // Keep the last known status through a temporary network failure.
      } finally {
        pending = false;
      }
    };
    void updateBadges();
    const timer = setInterval(updateBadges, 30_000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void updateBadges();
    });
    return () => {
      controller.abort();
      clearInterval(timer);
      listener.remove();
    };
  }, [dispatch, userId, isAuthenticated, isGuest, plan]);

  return refresh;
}
