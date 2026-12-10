import { useCallback, useEffect, useRef } from 'react';
import { useStore } from 'react-redux';
import apiClient from '@/api/client';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import type { RootState } from '@/redux/store';
import { setFuelLogs, setFuelPasses } from '@/redux/slices/fuelSlice';
import { applyPreferences, SYNCED_SETTING_KEYS } from '@/redux/slices/settingsSlice';
import type { FuelLog } from '@/types/fuelLog';
import type { FuelPassQr } from '@/types/fuelPass';

type Prefs = Partial<Record<(typeof SYNCED_SETTING_KEYS)[number], unknown>>;

function pickPrefs(s: RootState['settings']): Prefs {
  const out: Prefs = {};
  for (const k of SYNCED_SETTING_KEYS) out[k] = s[k];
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
  const passes = useAppSelector((s) => s.fuel.passes);
  const vehicles = useAppSelector((s) => s.vehicles.vehicles);
  const prefsJson = useAppSelector((s) => JSON.stringify(pickPrefs(s.settings)));

  const ready = useRef(false);
  const knownLogs = useRef(new Set<string>());
  const knownPasses = useRef<Record<string, string>>({});
  const lastPrefs = useRef('');

  useEffect(() => {
    if (!signedIn) ready.current = false;
  }, [signedIn]);

  const pull = useCallback(
    async (vehicleIds: string[]) => {
      ready.current = false;
      const owned = new Set(vehicleIds);
      const local = store.getState();
      const [prefRes, logRes, passRes] = await Promise.all([
        apiClient.get<{ preferences: Prefs | null }>('/preferences'),
        apiClient.get<{ logs: FuelLog[] }>('/fuel-logs'),
        apiClient.get<{ passes: FuelPassQr[] }>('/fuel-passes'),
      ]);

      // Fuel fills: upload this device's fills the server has never seen.
      const serverLogs = logRes.data.logs;
      const seen = new Set(serverLogs.map((l) => l.id));
      const missing = local.fuel.logs.filter((l) => owned.has(l.vehicleId) && !seen.has(l.id));
      const uploaded = await Promise.allSettled(
        missing.map((l) => apiClient.post<{ log: FuelLog }>('/fuel-logs', { ...l, clientId: l.id }).then((r) => r.data.log))
      );
      // A fill that failed to upload stays on this device and is tried again next load.
      const failed = missing.filter((_, i) => uploaded[i].status === 'rejected');
      const merged = [...serverLogs, ...uploaded.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : [])), ...failed].sort((a, b) =>
        b.date.localeCompare(a.date)
      );
      dispatch(setFuelLogs(merged));
      knownLogs.current = new Set([...serverLogs, ...uploaded.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))].map((l) => l.id));

      // Fuel Pass QRs: the server copy wins; a QR only this device has is uploaded.
      const mergedPasses: Record<string, FuelPassQr> = {};
      const onServer: Record<string, string> = {};
      for (const p of passRes.data.passes) {
        mergedPasses[p.vehicleId] = p;
        onServer[p.vehicleId] = p.qr;
      }
      for (const p of Object.values(local.fuel.passes)) {
        if (!owned.has(p.vehicleId) || mergedPasses[p.vehicleId]) continue;
        // Kept on this device either way; if the upload fails it is retried next load.
        mergedPasses[p.vehicleId] = p;
        try {
          await apiClient.put(`/fuel-passes/${encodeURIComponent(p.vehicleId)}`, { qr: p.qr, importedAt: p.importedAt });
          onServer[p.vehicleId] = p.qr;
        } catch {
          // left out of onServer
        }
      }
      dispatch(setFuelPasses(mergedPasses));
      knownPasses.current = onServer;

      // Preferences: the account's saved choices win; a first sync saves this device's.
      const server = prefRes.data.preferences;
      if (server) {
        const primary = server.primaryVehicleId;
        dispatch(applyPreferences({ ...server, primaryVehicleId: typeof primary === 'string' && owned.has(primary) ? primary : null } as never));
      } else {
        await apiClient.put('/preferences', pickPrefs(store.getState().settings)).catch(() => {});
      }
      lastPrefs.current = JSON.stringify(pickPrefs(store.getState().settings));
      ready.current = true;
    },
    [dispatch, store]
  );

  // New fills made on this device.
  useEffect(() => {
    if (!signedIn || !ready.current) return;
    for (const l of logs) {
      if (knownLogs.current.has(l.id)) continue;
      knownLogs.current.add(l.id);
      apiClient.post('/fuel-logs', { ...l, clientId: l.id }).catch(() => knownLogs.current.delete(l.id));
    }
  }, [logs, signedIn]);

  // QRs added, replaced or removed on this device.
  useEffect(() => {
    if (!signedIn || !ready.current) return;
    const known = knownPasses.current;
    for (const p of Object.values(passes)) {
      if (known[p.vehicleId] === p.qr) continue;
      known[p.vehicleId] = p.qr;
      apiClient.put(`/fuel-passes/${encodeURIComponent(p.vehicleId)}`, { qr: p.qr, importedAt: p.importedAt }).catch(() => delete known[p.vehicleId]);
    }
    const vehicleIds = new Set(vehicles.map((v) => v.id));
    for (const vid of Object.keys(known)) {
      if (passes[vid]) continue;
      delete known[vid];
      // A deleted vehicle takes its QR with it on the server; only an explicit removal is sent.
      if (vehicleIds.has(vid)) apiClient.delete(`/fuel-passes/${encodeURIComponent(vid)}`).catch(() => {});
    }
  }, [passes, vehicles, signedIn]);

  // Preference changes, batched so a quick series of taps is one request.
  useEffect(() => {
    if (!signedIn || !ready.current || prefsJson === lastPrefs.current) return;
    const timer = setTimeout(() => {
      lastPrefs.current = prefsJson;
      apiClient.put('/preferences', JSON.parse(prefsJson)).catch(() => {
        lastPrefs.current = '';
      });
    }, 600);
    return () => clearTimeout(timer);
  }, [prefsJson, signedIn]);

  return pull;
}
