import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useStore } from 'react-redux';
import apiClient from '@/api/client';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { RootState } from '@/redux/store';
import { createFuelSync } from './syncFuel';
import { applyPreferences, setEmailRemindersAvailable, SYNCED_SETTING_KEYS } from '@/redux/slices/settingsSlice';
import type { FuelLog } from '@/types/fuelLog';
import type { FuelPassQr } from '@/types/fuelPass';

type Prefs = Partial<Record<(typeof SYNCED_SETTING_KEYS)[number], unknown>>;

function pickPrefs(s: RootState['settings']): Prefs {
  const out: Prefs = {};
  for (const k of SYNCED_SETTING_KEYS) {
    if (k !== 'plan' && (k !== 'emailReminders' || s.emailRemindersAvailable)) out[k] = s[k];
  }
  return out;
}

/**
 * Keeps the things that used to live only on one device (fuel fills, Fuel Pass QRs and
 * account preferences such as the primary vehicle) in step with the server.
 *
 * `pull` runs when the account loads: it reads the server copy, uploads anything this
 * device has that the server lacks (data saved before syncing existed), and shows the
 * merged result. After that, every change made on this device is sent as it happens.
 */
export function useAccountSync() {
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const signedIn = useAppSelector((s) => s.auth.isAuthenticated && !s.auth.isGuest);
  const logs = useAppSelector((s) => s.fuel.logs);
  const passChanges = useAppSelector((s) => s.fuel.passChanges);
  const vehicles = useAppSelector((s) => s.vehicles.vehicles);
  const prefsJson = useAppSelector((s) => JSON.stringify(pickPrefs(s.settings)));

  const ready = useRef(false);
  const syncFuel = useMemo(() => createFuelSync({
    readLogs: () => apiClient.get<{ logs: FuelLog[] }>('/fuel-logs').then((r) => r.data.logs),
    readPasses: () => apiClient.get<{ passes: FuelPassQr[] }>('/fuel-passes').then((r) => r.data.passes),
    saveLog: (log) => apiClient.post('/fuel-logs', { ...log, clientId: log.id }),
    savePass: (pass) => apiClient.put(`/fuel-passes/${encodeURIComponent(pass.vehicleId)}`, { qr: pass.qr, importedAt: pass.importedAt }),
    removePass: (id) => apiClient.delete(`/fuel-passes/${encodeURIComponent(id)}`),
  }, store.getState, dispatch), [dispatch, store]);
  const lastPrefs = useRef('');

  useEffect(() => {
    if (!signedIn) ready.current = false;
  }, [signedIn]);

  const pull = useCallback(
    async (vehicleIds: string[]) => {
      ready.current = false;
      const owned = new Set(vehicleIds);
      const userId = store.getState().auth.user?.id;
      const [prefRes] = await Promise.allSettled([
        apiClient.get<{ preferences: Prefs | null; emailRemindersAvailable?: boolean }>('/preferences'),
        syncFuel(vehicleIds, true),
      ]);
      if (prefRes.status !== 'fulfilled' || !userId || store.getState().auth.user?.id !== userId) return;

      // Preferences: the account's saved choices win; a first sync saves this device's.
      dispatch(setEmailRemindersAvailable(prefRes.value.data.emailRemindersAvailable === true));
      const server = prefRes.value.data.preferences;
      if (server) {
        const primary = server.primaryVehicleId;
        dispatch(applyPreferences({ ...server, primaryVehicleId: typeof primary === 'string' && owned.has(primary) ? primary : null } as never));
      } else {
        await apiClient.put('/preferences', pickPrefs(store.getState().settings)).catch(() => {});
      }
      lastPrefs.current = JSON.stringify(pickPrefs(store.getState().settings));
      ready.current = true;
    },
    [dispatch, store, syncFuel]
  );

  useEffect(() => {
    if (!signedIn || vehicles.length === 0) return;
    syncFuel(vehicles.filter((v) => !v.locked).map((v) => v.id), false).catch(() => {});
  }, [logs, passChanges, vehicles, signedIn, syncFuel]);

  useEffect(() => {
    if (!signedIn || typeof window === 'undefined') return;
    const retry = () => syncFuel(store.getState().vehicles.vehicles.filter((v) => !v.locked).map((v) => v.id), true).catch(() => {});
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [signedIn, store, syncFuel]);

  // Preference changes, batched so a quick series of taps is one request.
  useEffect(() => {
    if (!signedIn || !ready.current || prefsJson === lastPrefs.current) return;
    const timer = setTimeout(() => {
      const previous = lastPrefs.current;
      const before: Prefs = previous ? JSON.parse(previous) : {};
      const after: Prefs = JSON.parse(prefsJson);
      // Only send changed fields. An old toggle value must not undo an email opt-out
      // when someone edits a different preference in a still-open tab.
      const changes = Object.fromEntries(SYNCED_SETTING_KEYS
        .filter((key) => key in after && after[key] !== before[key])
        .map((key) => [key, after[key]]));
      lastPrefs.current = prefsJson;
      if (Object.keys(changes).length) {
        apiClient.put('/preferences', changes).catch(() => {
          if (lastPrefs.current === prefsJson) lastPrefs.current = previous;
        });
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [prefsJson, signedIn]);

  return pull;
}
