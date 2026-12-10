import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { FuelLog } from '@/types/fuelLog';
import { FuelPassQr } from '@/types/fuelPass';

interface FuelState {
  logs: FuelLog[];
  /** Imported official fuel pass QRs, keyed by vehicle id. Synced to the account when signed in. */
  passes: Record<string, FuelPassQr>;
}

const initialState: FuelState = {
  logs: [],
  passes: {},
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
    },
    setFuelPassQr(state, action: PayloadAction<FuelPassQr>) {
      state.passes[action.payload.vehicleId] = action.payload;
    },
    removeFuelPassQr(state, action: PayloadAction<string>) {
      delete state.passes[action.payload];
    },
    setFuelPasses(state, action: PayloadAction<Record<string, FuelPassQr>>) {
      state.passes = action.payload && typeof action.payload === 'object' ? action.payload : {};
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

export const { addFuelLog, removeFuelLogsForVehicle, setFuelLogs, clearFuelLogs, setFuelPassQr, removeFuelPassQr, setFuelPasses } = fuelSlice.actions;
export default fuelSlice.reducer;
