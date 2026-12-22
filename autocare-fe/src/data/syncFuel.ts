import { acknowledgeFuelPassChange, mergeRemoteFuel } from '@/redux/slices/fuelSlice';
import type { FuelLog } from '@/types/fuelLog';
import type { FuelPassQr } from '@/types/fuelPass';
import type { AppDispatch, RootState } from '@/redux/store';

export interface FuelSyncApi {
  readLogs(): Promise<FuelLog[]>;
  readPasses(): Promise<FuelPassQr[]>;
  saveLog(log: FuelLog): Promise<unknown>;
  savePass(pass: FuelPassQr): Promise<unknown>;
  removePass(vehicleId: string): Promise<unknown>;
}

export function createFuelSync(api: FuelSyncApi, getState: () => RootState, dispatch: AppDispatch) {
  let tail: Promise<unknown> = Promise.resolve();
  let knownLogs = new Set<string>();
  let loadedUser: string | null = null;
  const currentUser = () => {
    const { auth } = getState();
    return auth.isAuthenticated && !auth.isGuest ? auth.user?.id ?? null : null;
  };

  // Serialize reads and writes so a slow PUT cannot finish after a newer DELETE
  // from the same client. Failed operations stay queued in local state for retry.
  return (vehicleIds: string[], pull: boolean) => {
    const userId = currentUser();
    const run = tail.then(async () => {
      if (!userId || currentUser() !== userId) return;
      const owned = new Set(vehicleIds);
      if (pull || loadedUser !== userId) {
        const [logs, passes] = await Promise.all([api.readLogs(), api.readPasses()]);
        if (currentUser() !== userId) return;
        knownLogs = new Set(logs.map((log) => log.id));
        loadedUser = userId;
        // Merge inside the reducer against the latest local state after the network wait.
        dispatch(mergeRemoteFuel({ logs, passes, vehicleIds, userId }));
      }

      const fuel = getState().fuel;
      await Promise.allSettled(fuel.logs.filter((log) => owned.has(log.vehicleId) && !knownLogs.has(log.id)).map(async (log) => {
        await api.saveLog(log);
        knownLogs.add(log.id);
      }));
      for (const [vehicleId, change] of Object.entries(getState().fuel.passChanges)) {
        if (currentUser() !== userId) return;
        if (!owned.has(vehicleId)) continue;
        try {
          if (change.pass) await api.savePass(change.pass);
          else await api.removePass(vehicleId);
          if (currentUser() === userId) dispatch(acknowledgeFuelPassChange({ vehicleId, id: change.id }));
        } catch {
          // Keep the pending change in the cached queue.
        }
      }
    });
    tail = run.catch(() => {});
    return run;
  };
}
