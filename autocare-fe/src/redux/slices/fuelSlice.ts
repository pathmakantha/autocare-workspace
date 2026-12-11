import { createSlice, nanoid, PayloadAction } from '@reduxjs/toolkit';
import { FuelLog } from '@/types/fuelLog';
import { FuelPassQr } from '@/types/fuelPass';

export interface FuelPassChange {
  pass: FuelPassQr | null;
  id: string;
}

interface FuelState {
  logs: FuelLog[];
  /** Imported official fuel pass QRs, keyed by vehicle id. Synced to the account when signed in. */
  passes: Record<string, FuelPassQr>;
  passChanges: Record<string, FuelPassChange>;
  importedLegacyPasses: Record<string, true>;
}

const initialState: FuelState = {
  logs: [],
  passes: {},
  passChanges: {},
  importedLegacyPasses: {},
};

// Kept on the device for guests, and also saved to the account when signed in
// (data/useAccountSync.ts); the local copy lets the screen open offline.
const fuelSlice = createSlice({
  name: 'fuel',
  initialState,
  reducers: {
    addFuelLog(state, action: PayloadAction<FuelLog>) {
      state.logs.unshift(action.payload);
    },
    removeFuelLogsForVehicle(state, action: PayloadAction<string>) {
      state.logs = state.logs.filter((f) => f.vehicleId !== action.payload);
      delete state.passes[action.payload];
      delete state.passChanges[action.payload];
    },
    setFuelPassQr: {
      prepare(pass: FuelPassQr) {
        return { payload: { pass, id: nanoid() } };
      },
      reducer(state, { payload }: PayloadAction<{ pass: FuelPassQr; id: string }>) {
        state.passes[payload.pass.vehicleId] = payload.pass;
        state.passChanges[payload.pass.vehicleId] = payload;
      },
    },
    removeFuelPassQr: {
      prepare(vehicleId: string) {
        return { payload: { vehicleId, id: nanoid() } };
      },
      reducer(state, { payload }: PayloadAction<{ vehicleId: string; id: string }>) {
        delete state.passes[payload.vehicleId];
        state.passChanges[payload.vehicleId] = { pass: null, id: payload.id };
      },
    },
    acknowledgeFuelPassChange(state, { payload }: PayloadAction<{ vehicleId: string; id: string }>) {
      if (state.passChanges[payload.vehicleId]?.id === payload.id) delete state.passChanges[payload.vehicleId];
    },
    restoreFuelPassCache(state, { payload }: PayloadAction<Pick<FuelState, 'passes' | 'passChanges' | 'importedLegacyPasses'>>) {
      state.passes = payload.passes;
      state.passChanges = payload.passChanges;
      state.importedLegacyPasses = payload.importedLegacyPasses;
    },
    mergeRemoteFuel(state, { payload }: PayloadAction<{ logs: FuelLog[]; passes: FuelPassQr[]; vehicleIds: string[]; userId: string }>) {
      const owned = new Set(payload.vehicleIds);
      const logs = new Map(state.logs.filter((log) => owned.has(log.vehicleId)).map((log) => [log.id, log]));
      for (const log of payload.logs) if (owned.has(log.vehicleId)) logs.set(log.id, log);
      state.logs = [...logs.values()].sort((a, b) => b.date.localeCompare(a.date));

      const remote = Object.fromEntries(payload.passes.filter((pass) => owned.has(pass.vehicleId)).map((pass) => [pass.vehicleId, pass]));
      if (!state.importedLegacyPasses[payload.userId]) {
        for (const pass of Object.values(state.passes)) {
          const id = pass.vehicleId;
          if (owned.has(id) && !remote[id] && !state.passChanges[id]) {
            state.passChanges[id] = { id: pass.importedAt, pass };
          }
        }
        state.importedLegacyPasses[payload.userId] = true;
      }
      for (const id of Object.keys(state.passChanges)) {
        if (!owned.has(id)) continue;
        const { pass } = state.passChanges[id];
        if (pass) remote[id] = pass;
        else delete remote[id];
      }
      state.passes = remote;
    },
    setFuelLogs(state, action: PayloadAction<FuelLog[]>) {
      state.logs = action.payload;
    },
    clearFuelLogs(state) {
      state.logs = [];
      state.passes = {};
    },
  },
});

export const { addFuelLog, removeFuelLogsForVehicle, setFuelLogs, clearFuelLogs, setFuelPassQr, removeFuelPassQr, acknowledgeFuelPassChange, restoreFuelPassCache, mergeRemoteFuel } = fuelSlice.actions;
export default fuelSlice.reducer;
